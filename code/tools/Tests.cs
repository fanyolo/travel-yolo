// Build with code\build.ps1 -Test. Runs the real WebView and native import code against an isolated catalogue.
using System;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Threading.Tasks;
using Microsoft.Web.WebView2.Core;

namespace TravelYolo
{
    public sealed partial class TravelWindow
    {
        string BuildFile(string name){ return Path.Combine(Program.TestRoot,name); }
        bool videoFixture;
        string[] TestFiles()
        {
            string day=Path.Combine(Program.Root,@"code\web\assets\day.jpg");
            string night=Path.Combine(Program.Root,@"code\web\assets\night.jpg");
            if(videoFixture)return new[]{BuildFile("sample.webm")};
            return new[]{ day, night, day };
        }
        async Task<string> JS(string expr)
        {
            return await web.CoreWebView2.ExecuteScriptAsync("(()=>{const $=id=>document.getElementById(id);"+expr+"})()");
        }
        async Task WaitFor(string expr)
        {
            for(int i=0;i<65;i++)
            {
                if(await JS("return !!("+expr+")")=="true")return;
                await Task.Delay(100);
            }
            throw new Exception("Timeout " + expr + " " + await JS("return [document.body.innerText,document.body.dataset,$('sphere').dataset.engine]"));
        }
        async Task MakeVideo(bool mp4=false)
        {
            await JS("window.fixture=null;const mime="+(mp4?"'video/mp4;codecs=avc1.42001E'":"'video/webm;codecs=vp8'")+";"+@"const c=document.createElement('canvas');c.width=480;c.height=270;" + @"
                const g=c.getContext('2d'),s=c.captureStream(15),r=new MediaRecorder(s,{mimeType:mime});
                r.ondataavailable=e=>{const f=new FileReader();f.onload=()=>window.fixture=f.result.split(',')[1];f.readAsDataURL(e.data)};
                r.start();let n=0;const timer=setInterval(()=>{g.fillStyle='#185694';g.fillRect(0,0,480,270);
                g.fillStyle='white';g.font='36px Segoe UI';g.fillText('travel-yolo-f',60+4*n,148);
                if(++n>19){clearInterval(timer);r.stop();s.getTracks().forEach(t=>t.stop())}},70)");
            await WaitFor("window.fixture");
            var data=Library.Serializer().Deserialize<string>(await JS("return window.fixture"));
            File.WriteAllBytes(BuildFile(mp4?"sample.mp4":"sample.webm"),Convert.FromBase64String(data));
        }
        async Task BatchChecks()
        {
            var active=album.Photos.Where(p=>!p.removed).ToArray();
            var kept=album.Photos.Single(p=>p.removed);
            await JS("document.querySelector('[data-filter=all]').click();$('choose').click();$('gallery').querySelector('.tile').click()");
            await WaitFor("document.querySelectorAll('.tile[aria-pressed=true]').length===1");
            await JS("document.querySelector('[data-filter=photo]').click()");
            await WaitFor("$('batchBar').hidden && !$('gallery').querySelector('.tile[aria-pressed=true]')");
            await JS("$('choose').click();document.querySelector('.group:has(.tile:nth-child(2)) .citySelect').click()");
            await WaitFor("document.querySelectorAll('.tile[aria-pressed=true]').length===2");
            await Snap("batch");
            await JS("$('allShown').click();$('batchDelete').click()");
            await WaitFor("$('confirm').open && $('confirm').innerText.includes('3 项')");
            await JS("$('keep').click();$('exitSelection').click()");
            if(album.Photos.Count(p=>p.removed)!=1)throw new Exception("cancelled batch changed album");
            await JS("document.querySelector('[data-filter=all]').click();$('choose').click();const tiles=document.querySelectorAll('#gallery .tile');tiles[0].click();tiles[tiles.length-1].dispatchEvent(new MouseEvent('click',{shiftKey:true}));$('batchDelete').click();$('remove').click()");
            await WaitFor("document.body.dataset.count==='0' && $('batchBar').hidden && $('busy').hidden");
            await JS("document.querySelector('[data-filter=removed]').click();$('choose').click();$('allShown').click();document.querySelector('[data-id=\""+kept.id+"\"]').click();$('batchRestore').click();$('remove').click()");
            await WaitFor("document.body.dataset.count==='"+active.Length+"' && $('batchBar').hidden");
            if(!kept.removed||active.Any(p=>p.removed))throw new Exception("wrong items restored");
            bool refused=false;
            try{album.ChangeMany(new[]{kept.id,active[0].id},"purge");}catch(InvalidOperationException){refused=true;}
            if(!refused)throw new Exception("invalid selection accepted");
            await JS("document.querySelector('[data-filter=all]').click();$('choose').click();$('allShown').click();$('batchDelete').click();$('remove').click()");
            await WaitFor("document.body.dataset.count==='0' && $('batchBar').hidden");
            var ids=active.Select(p=>p.id).ToArray();
            bool rolledBack=false;
            using(var guard=File.Open(album.SafePath(active.Last().file),FileMode.Open,FileAccess.Read,FileShare.None))
            {
                try{album.ChangeMany(ids,"purge");}catch(IOException){rolledBack=true;}
            }
            if(!rolledBack||active.Any(p=>!File.Exists(album.SafePath(p.file)))||album.Photos.Count!=active.Length+1)
                throw new Exception("locked file rollback failed");
            await JS("document.querySelector('[data-filter=removed]').click();$('choose').click();$('allShown').click();document.querySelector('[data-id=\""+kept.id+"\"]').click();$('batchDelete').click()");
            await WaitFor("$('confirm').open && $('confirm').innerText.includes('无法撤销')");
            await Snap("batch-confirm");
            await JS("$('remove').click()");
            await WaitFor("$('batchBar').hidden && $('gallery').querySelectorAll('.tile').length===1 && $('busy').hidden");
            if(active.Any(p=>File.Exists(album.SafePath(p.file))||File.Exists(album.SafePath(p.thumb))) ||
                !File.Exists(album.SafePath(kept.file)) || new Library(album.Root).Photos.Single().id!=kept.id)
                throw new Exception("batch purge mismatch");
            if(active.Where(p=>p.city.id!=kept.city.id).Any(p=>Directory.Exists(Path.GetDirectoryName(album.SafePath(p.file)))) ||
               !Directory.Exists(Path.GetDirectoryName(album.SafePath(kept.file))))throw new Exception("batch folder cleanup mismatch");
        }
        void CheckOldFolders()
        {
            string parent=Path.Combine(album.Root,"photos");
            string empty=Directory.CreateDirectory(Path.Combine(parent,"1809498_桂林")).FullName;
            string oldLabel=Directory.CreateDirectory(Path.Combine(parent,"2988507_巴黎")).FullName;
            string shortId=Directory.CreateDirectory(Path.Combine(parent,"362_Shahrak-e_Qods")).FullName;
            string personal=Path.Combine(Directory.CreateDirectory(Path.Combine(parent,"1815577_长沙")).FullName,"personal.txt");
            File.WriteAllText(personal,"unrelated");
            string unknown=Directory.CreateDirectory(Path.Combine(parent,"1809498_notes")).FullName;
            new Library(album.Root);
            if(Directory.Exists(empty)||Directory.Exists(oldLabel)||Directory.Exists(shortId)||!Directory.Exists(unknown)||!File.Exists(personal))
                throw new Exception("startup folder cleanup mismatch");
        }
        async Task Snap(string name)
        {
            await Task.Delay(350);
            using (var fs=File.Create(BuildFile(name+".png")))
                await web.CoreWebView2.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,fs);
        }
        async Task Pointer(string kind, int dx=0)
        {
            await JS("const el=$('stage'),r=el.getBoundingClientRect();el.setPointerCapture=()=>{};" +
                "el.dispatchEvent(new PointerEvent('pointer"+kind+"',{pointerId:1,clientX:r.width/2+("+dx+"),clientY:r.top+r.height/2}))");
        }
        async void RunTests(object sender,CoreWebView2NavigationCompletedEventArgs e)
        {
            string log = BuildFile("test.txt");
            File.WriteAllText(log, "navigation "+e.WebErrorStatus+Environment.NewLine);
            try
            {
                await WaitFor("document.body.dataset.ready && document.body.dataset.count==='0'");
                File.AppendAllText(log,await JS("return [innerWidth,innerHeight,devicePixelRatio,$('sphere').dataset.engine]")+Environment.NewLine);
                await JS("for(const a of $('intro').getAnimations({subtree:true})){a.pause();a.currentTime=2660}");
                await WaitFor("$('journey').width>600");
                await Snap("journey");
                await JS("for(const a of $('intro').getAnimations({subtree:true})){a.pause();a.currentTime=4140}");
                await Snap("shutter");
                await JS("for(const a of $('intro').getAnimations({subtree:true})){a.pause();a.currentTime=5050}");
                await Snap("flight");
                await JS("for(const a of $('intro').getAnimations({subtree:true})){a.pause();a.currentTime=6810}");
                await Snap("launch");
                await WaitFor("document.querySelector('.tagline').textContent==='地球Online，由你记录' && $('horizon').width>0");
                await JS("for(const a of $('intro').getAnimations({subtree:true})){a.play()}");
                await WaitFor("$('intro').hidden");
                await JS("if($('borders').checked)$('borders').click();if($('labels').checked)$('labels').click()");
                await WaitFor("$('brand').textContent==='travel-yolo' && !$('brand').querySelector('svg') && document.querySelector('.wordmark').textContent==='travel-yolo-f'");
                await Snap("map");
                await JS("$('options').click();$('borders').click();$('labels').click()");
                await WaitFor("!$('geography').hidden");
                await Snap("layers");
                await JS("$('labels').click();$('borders').click()");
                await WaitFor("$('geography').hidden");
                await JS("$('borders').click();$('labels').click()");
                await JS("$('quiet').click()");
                await WaitFor("document.body.classList.contains('earthOnly') && $('full').title.includes('退出')");
                await Snap("earth-only");
                await JS("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))");
                await WaitFor("!document.body.classList.contains('earthOnly') && !$('full').title.includes('退出')");
                await JS("$('borders').click();$('labels').click();$('search').focus();$('search').value='东京';$('search').dispatchEvent(new Event('input'))");
                await WaitFor("$('suggest-0').innerText.includes('Tokyo') && $('suggest-0').innerText.includes('Japan')");
                await JS("$('clear').click()");
                await JS("$('light').click()");
                await Snap("night");
                await JS("$('light').click();$('search').focus();$('search').value='shanghai';$('search').dispatchEvent(new Event('input'));");
                await WaitFor("$('suggest-0').innerText.includes('上海')");
                await JS("$('suggest-0').click()");
                await WaitFor("$('cityName').textContent==='上海' && !$('panel').hidden && !document.querySelector('.visited.pin')");
                await Task.Delay(650);
                await Snap("select");
                await Pointer("down"); await Pointer("move",35);
                await WaitFor("getComputedStyle($('pins').firstChild).display==='none'");
                await Pointer("move",0); await Pointer("up");
                await JS("$('closeCity').click()");
                await Task.Delay(125);
                await Pointer("move");
                await WaitFor("!$('hover').hidden && $('hover').textContent==='上海'");
                await Pointer("down"); await Pointer("up");
                await WaitFor("!$('panel').hidden && $('cityName').textContent==='上海'");
                await Task.Delay(700);
                await JS("$('addCityPhotos').click()");
                await WaitFor("document.body.dataset.count==='2' && $('busy').hidden && $('previews').children.length===2 && document.querySelector('#pins .visited') && $('toast').textContent.includes('跳过 1')");
                await WaitFor("$('previews').querySelector('img').naturalWidth>0");
                await Snap("photos");
                await JS("$('previews').firstChild.click()");
                await WaitFor("$('original').naturalWidth > 0");
                await JS("$('love').click()");
                await WaitFor("$('love').classList.contains('liked')");
                await JS("$('closeViewer').click();$('more').click()");
                await WaitFor("!$('album').hidden && $('gallery').querySelectorAll('.tile').length===2");
                await Snap("album");
                var reread = new Library(album.Root);
                if(reread.Photos.Count!=2||!reread.Photos.Any(p=>p.favorite)||reread.Photos.Any(p=>!File.Exists(reread.SafePath(p.file))))
                    throw new Exception("catalogue reload");
                await JS("$('albumBtn').click();$('closeCity').click();$('toast').hidden=true");
                await Task.Delay(230);
                await Snap("blue");
                await Pointer("down"); await Pointer("move",40);
                await WaitFor("getComputedStyle($('pins').firstChild).display!=='none' && $('pins').firstChild.classList.contains('visited')");
                await Pointer("up",40);
                await Pointer("down",40);await Pointer("move");await Pointer("up");
                await JS("window.measureDot=()=>parseFloat(getComputedStyle($('pins').firstChild,'::before').width);window.startDot=measureDot()");
                await JS("$('plus').click()");
                await Task.Delay(300);
                await WaitFor("parseFloat($('stage').style.getPropertyValue('--scale'))>1.06");
                await JS("for(let i=0;i<8;i++)$('stage').dispatchEvent(new WheelEvent('wheel',{clientX:innerWidth/2,clientY:innerHeight/2,deltaY:-160}))");
                await WaitFor("+$('sphere').dataset.tiles>0");
                await Snap("zoom");
                await JS("window.midDot=measureDot();window.wheelTest=deltaY=>$('stage').dispatchEvent(new WheelEvent('wheel',{clientX:innerWidth/2,clientY:innerHeight/2,deltaY})); for(let i=0;i<4;i++)wheelTest(-160)");
                await WaitFor("measureDot()>39 && measureDot()>midDot && midDot>startDot && !$('pins').firstChild.hidden");
                await JS("window.maxDot=measureDot();wheelTest(160)");
                await WaitFor("measureDot()<maxDot && measureDot()>midDot");
                File.AppendAllText(log,await JS("return ['dot diameters',startDot,midDot,maxDot,measureDot()]")+Environment.NewLine);
                await JS("$('light').click()");
                await Task.Delay(480);
                await Snap("zoom-night");
                await JS("$('light').click()");
                File.AppendAllText(log,await JS("return ['HD',$('sphere').dataset.tiles,$('sphere').getContext('webgl2').getError()]")+Environment.NewLine);
                await JS("$('reset').click()");
                await Task.Delay(720);
                await JS("$('albumBtn').click()");
                for(int i=1;i>=0;i--){
                    await JS("$('gallery').querySelector('.tile').click();$('trash').click();$('remove').click()");
                    await WaitFor("document.body.dataset.count==='"+i+"' && !$('viewer').open");
                }
                await WaitFor("!document.querySelector('#pins .visited')");
                await JS("$('filters').lastElementChild.click();$('gallery').querySelector('.tile').click();$('restore').click()");
                await WaitFor("document.body.dataset.count==='1' && document.querySelector('#pins .visited')");
                await JS("$('albumBtn').click();$('search').focus();$('search').value='好地方';$('search').dispatchEvent(new Event('input'));$('manual').click()");
                await WaitFor("$('stage').classList.contains('placing')");
                await Pointer("down"); await Pointer("up");
                await WaitFor("$('newCity').open");
                await JS("$('create').requestSubmit()");
                await WaitFor("$('cityName').textContent==='好地方'");
                await JS("$('addCityPhotos').click()");
                await WaitFor("document.body.dataset.count==='3' && $('pins').children.length===2 && $('busy').hidden");
                await WaitFor("$('previews').querySelector('img').naturalWidth>0");
                if (new Library(album.Root).Photos.Select(p=>p.city.id).Distinct().Count()!=2)
                    throw new Exception("custom city");
                await JS("$('closeCity').click();$('search').focus();$('coordinate').click();$('customName').value='Island';$('longitude').value='190';$('latitude').value='-12.26';$('create').requestSubmit()");
                await WaitFor("$('newCity').open && !$('longitude').validity.valid");
                await JS("$('longitude').value='117.335';$('create').requestSubmit()");
                await WaitFor("$('cityName').textContent==='Island'");
                await MakeVideo();videoFixture=true;
                await JS("$('addCityPhotos').click()");
                await WaitFor("document.body.dataset.count==='4' && $('previews').querySelector('video')");
                await JS("$('previews').firstChild.click();$('player').muted=true;$('player').play()");
                await WaitFor("$('player').videoWidth===480 && $('player').currentTime>0");
                await Snap("player");
                await JS("$('closeViewer').click();$('albumBtn').click();$('toast').hidden=true");
                await WaitFor("$('gallery').children.length===3 && $('gallery').querySelectorAll('.tile').length===4");
                await Snap("groups");
                await JS("document.querySelector('[data-filter=photo]').click()");
                await WaitFor("$('gallery').children.length===2 && !$('gallery').querySelector('video')");
                await JS("document.querySelector('[data-filter=video]').click()");
                await WaitFor("$('gallery').children.length===1 && $('gallery').querySelector('video')");
                await JS("document.querySelector('[data-filter=all]').click()");
                await JS("$('backup').click();$('startTransfer').click()");
                await WaitFor("$('toast').textContent.includes('备份已保存')");
                string file=BuildFile("test-backup.zip");
                var fresh=new Library(BuildFile("fresh-"+Guid.NewGuid().ToString("N")));
                Action<int,int> nop=(a,b)=>{};
                if(fresh.ImportBackup(file,nop)!=5 || fresh.ImportBackup(file,nop)!=0 ||
                    !fresh.Photos.Any(p=>p.favorite) || !fresh.Photos.Any(p=>p.removed) ||
                    !fresh.Photos.Any(p=>p.file.EndsWith(".webm")&&p.city.lat==-12.26&&p.city.lon==117.335))
                    throw new Exception("backup mismatch");
                foreach(var p in fresh.Photos)
                    if(!File.Exists(fresh.SafePath(p.file))||!File.Exists(fresh.SafePath(p.thumb)))throw new Exception("missing file");
                var removed=album.Photos.Single(p=>p.removed);
                await JS("$('filters').lastElementChild.click();$('gallery').querySelector('.tile').click();$('purge').click();$('remove').click()");
                await WaitFor("!$('viewer').open && $('gallery').children.length===0");
                if(File.Exists(album.SafePath(removed.file))||File.Exists(album.SafePath(removed.thumb))||
                    !File.Exists(Path.Combine(Program.Root,@"code\web\assets",removed.name)))throw new Exception("purge mismatch");
                await JS("$('recover').click();$('startTransfer').click()");
                await WaitFor("$('toast').textContent.includes('已合并 1') && $('gallery').querySelector('.tile')");
                await JS("$('filters').firstElementChild.click();$('gallery').querySelector('.tile video').parentElement.click();$('trash').click();$('remove').click()");
                await WaitFor("!$('viewer').open && document.body.dataset.count==='3'");
                string island=Path.GetDirectoryName(album.SafePath(album.Photos.Single(p=>p.file.EndsWith(".webm")).file));
                await JS("$('filters').lastElementChild.click();$('gallery').querySelector('.tile video').parentElement.click();$('purge').click();$('remove').click()");
                await WaitFor("!$('viewer').open && !$('gallery').querySelector('video')");
                if(Directory.Exists(island)||album.Photos.Any(p=>p.file.EndsWith(".webm"))||!File.Exists(BuildFile("sample.webm")))throw new Exception("video purge");
                File.AppendAllText(log,"WebM playback, purge, merge and duplicates OK"+Environment.NewLine);
                if(await JS("return MediaRecorder.isTypeSupported('video/mp4;codecs=avc1.42001E')")=="true")
                {
                    await MakeVideo(true);
                    var movie=BuildFile("sample.mp4");
                    var report=album.Import(album.Photos[0].city,new[]{movie},nop);
                    if(report.added!=1)throw new Exception("MP4 import");
                    Sync();
                    await JS("document.querySelector('[data-filter=video]').click()");
                    await WaitFor("$('gallery').querySelector('.tile video')");
                    await JS("$('gallery').querySelector('.tile').click();$('player').muted=true;$('player').play()");
                    await WaitFor("$('player').videoWidth===480 && $('player').currentTime>0");
                    await JS("$('closeViewer').click()");
                    File.AppendAllText(log,"MP4 playback OK"+Environment.NewLine);
                }
                string damaged=BuildFile("damaged.zip");
                File.Copy(file,damaged,true);
                using(var f=new FileStream(damaged,FileMode.Open,FileAccess.ReadWrite))
                using(var z=new System.IO.Compression.ZipArchive(f,System.IO.Compression.ZipArchiveMode.Update))
                {
                    using(var item=z.Entries.Last().Open()){item.Position=5;int old=item.ReadByte();item.Position=5;item.WriteByte((byte)(old^1));}
                }
                var empty=new Library(BuildFile("failed-restore-"+Guid.NewGuid().ToString("N")));
                bool rejected=false;
                try{empty.ImportBackup(damaged,nop);}catch(InvalidDataException){rejected=true;}
                if(!rejected || empty.Photos.Count!=0 || Directory.GetFiles(Path.Combine(empty.Root,"photos"),"*",SearchOption.AllDirectories).Length!=0)
                    throw new Exception("damaged backup not rolled back");
                File.AppendAllText(log,"Damaged backup rolled back"+Environment.NewLine);
                await BatchChecks();
                CheckOldFolders();
                File.AppendAllText(log,"Empty folder cleanup and non-empty folder retention OK"+Environment.NewLine);
                File.AppendAllText(log,"Batch checks OK"+Environment.NewLine+"PASS");
            }
            catch(Exception ex)
            {
                File.AppendAllText(log,ex.ToString()+Environment.NewLine);
                
            }
            finally{Close();}
        }
    }
}

