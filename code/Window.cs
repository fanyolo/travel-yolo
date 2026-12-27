using System;
using System.Drawing;
using System.IO;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace TravelYolo
{
    public sealed partial class TravelWindow
    {
        bool full;
        FormWindowState previousState;
        Rectangle previousBounds;
        void ToggleFullScreen()
        {
            if(!full)
            {
                var monitor=Screen.FromControl(this);
                previousState=WindowState;
                previousBounds=previousState==FormWindowState.Normal?Bounds:RestoreBounds;
                WindowState=FormWindowState.Normal;
                FormBorderStyle=FormBorderStyle.None;
#if !TEST
                Bounds=monitor.Bounds;
#endif
            }
            else
            {
                FormBorderStyle=FormBorderStyle.Sizable;
                Bounds=previousBounds;
                WindowState=previousState;
            }
            full=!full;
            Send(new {type="fullscreen",active=full});
        }

        async Task Transfer(bool export)
        {
            string file;
#if TEST
            file=Path.Combine(Program.TestRoot,"test-backup.zip");
#else
            using(FileDialog picker=export?(FileDialog)new SaveFileDialog{
                FileName="travel-yolo-"+DateTime.Now.ToString("yyyyMMdd-HHmmss")+".zip",OverwritePrompt=true
            }:new OpenFileDialog{CheckFileExists=true})
            {
                picker.AddExtension=true;
                picker.DefaultExt="zip";
                picker.Title=export?"保存完整相册备份":"从备份合并相册";
                picker.Filter="travel-yolo 备份 (*.zip)|*.zip";
                picker.RestoreDirectory=true;
                if(picker.ShowDialog(this)!=DialogResult.OK)return;
                file=picker.FileName;
            }
#endif
            importing=true;
            string label=export?"正在保存备份":"正在校验和导入备份";
            try
            {
                Send(new {type="progress",done=0,total=0,label});
                Action<int,int> progress=(n,total)=>{
                    if(n%Math.Max(1,total/150)==0 || n==total)
                        BeginInvoke(new Action(()=>Send(new {type="progress",done=n,total,label})));
                };
                int count=await Task.Run(()=>{
                    if(!export)return album.ImportBackup(file,progress);
                    album.ExportBackup(file,progress);
                    return album.Photos.Count;
                });
                Sync();
                Send(new {type="info",message=export?"备份已保存 · "+count+" 个文件":"已合并 "+count+" 个文件，重复项保留本地记录"});
            }
            finally { importing=false; }
        }
    }
}
