using System;
using System.Drawing;
using System.Diagnostics;
using System.IO;
using System.Runtime.InteropServices;
using System.Reflection;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace TravelYolo
{
    static class Program
    {
        public static readonly string Root = AppDomain.CurrentDomain.BaseDirectory;
        public static readonly string Runtime = Path.Combine(Root, @"code\runtime");
#if TEST
        public static readonly string TestRoot=Path.Combine(Root,@".build\run-"+Guid.NewGuid().ToString("N"));
#endif
        [STAThread]
        static void Main()
        {
            AppDomain.CurrentDomain.AssemblyResolve += (sender, args) =>
            {
                string name = new AssemblyName(args.Name).Name;
                return name == "Microsoft.Web.WebView2.Core" || name == "Microsoft.Web.WebView2.WinForms"
                    ? Assembly.LoadFrom(Path.Combine(Runtime, name + ".dll")) : null;
            };
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            try { Run(); }
            catch (Exception e)
            {
#if TEST
                File.WriteAllText(Path.Combine(Root, @".build\error.txt"), e.ToString());
#else
                MessageBox.Show("无法打开 travel-yolo。\n" + e.Message, "travel-yolo", MessageBoxButtons.OK, MessageBoxIcon.Warning);
#endif
            }
        }

        [System.Runtime.CompilerServices.MethodImpl(System.Runtime.CompilerServices.MethodImplOptions.NoInlining)]
        static void Run()
        {
            CoreWebView2Environment.SetLoaderDllFolderPath(Runtime);
#if TEST
            string data = Path.Combine(TestRoot, "album");
#else
            string data = Path.Combine(Root, "data");
#endif
            Directory.CreateDirectory(data);
            FileStream writer;
            try { writer = File.Open(Path.Combine(data, ".lock"), FileMode.OpenOrCreate, FileAccess.ReadWrite, FileShare.None); }
            catch (IOException) { throw new IOException("数据目录正在使用中。请查看已打开的 travel-yolo 窗口。"); }
            using (writer)
            using (var form = new TravelWindow(new Library(data))) Application.Run(form);
        }
    }

    public class Request
    {
        public string op, id;
        public string[] ids;
        public City city;
    }

    public sealed partial class TravelWindow : Form
    {
        [DllImport("dwmapi.dll")]
        static extern int DwmSetWindowAttribute(IntPtr handle, int attribute, ref int value, int size);
        const string AppUrl = "https://app.travel-yolo.local/index.html";
        readonly WebView2 web = new WebView2();
        readonly Library album;
        bool importing;

        public TravelWindow(Library album)
        {
            this.album = album;
            Text = "travel-yolo";
            Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
            ShowIcon = false;
            BackColor = Color.FromArgb(5, 10, 20);
            StartPosition = FormStartPosition.Manual;
            AutoScaleMode = AutoScaleMode.None;
            var area = Screen.FromPoint(Cursor.Position).WorkingArea;
            // Create the handle on the launch monitor, then measure its actual DPI before first paint.
            Location = new Point(area.Left+(area.Width-Width)/2,area.Top+(area.Height-Height)/2);
            Load += (s,e) => {
                double scale;
                using (var g = CreateGraphics()) scale = g.DpiX / 96.0;
                MinimumSize = new Size(Math.Min(area.Width,(int)(770*scale)),Math.Min(area.Height,(int)(545*scale)));
                Size = new Size(Math.Min((int)(area.Width*.94),(int)(1360*scale)),
                                Math.Min((int)(area.Height*.94),(int)(900*scale)));
                Location = new Point(area.Left+(area.Width-Width)/2,area.Top+(area.Height-Height)/2);
#if TEST
                if(Math.Abs(Left*2+Width-area.Left*2-area.Width)>1 ||
                   Math.Abs(Top*2+Height-area.Top*2-area.Height)>1)
                    throw new InvalidOperationException("Window centering failed");
                File.WriteAllText(Path.Combine(Program.TestRoot,"bounds.txt"),"Screen "+area+" Window "+Bounds+" DPI "+(scale*96));
                Location = new Point(-5000,0);
                ClientSize = new Size((int)(1280*scale),(int)(800*scale));
#endif
            };
            web.DefaultBackgroundColor = BackColor;
            web.Dock = DockStyle.Fill;
            web.AllowExternalDrop = false;
            Controls.Add(web);
            Shown += Start;
            FormClosing += (s, e) => {
                if (importing && e.CloseReason == CloseReason.UserClosing)
                {
                    e.Cancel = true;
                    Send(new { type = "info", message = "正在处理文件，请完成后再关闭。" });
                }
            };
#if TEST
            ShowInTaskbar = false;
#endif
        }

        async void Start(object sender, EventArgs args)
        {
            int dark = 1, color = 0x130B06;
            DwmSetWindowAttribute(Handle, 20, ref dark, sizeof(int));
            DwmSetWindowAttribute(Handle, 35, ref color, sizeof(int));
            try
            {
                string profile = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                                              "travel-yolo", "WebView2");
#if TEST
                profile = Path.Combine(Program.TestRoot, "profile");
#endif
                var env = await CoreWebView2Environment.CreateAsync(null, profile);
                await web.EnsureCoreWebView2Async(env);
                var core = web.CoreWebView2;
                core.Settings.AreDevToolsEnabled = false;
                core.Settings.AreDefaultContextMenusEnabled = false;
                core.Settings.AreBrowserAcceleratorKeysEnabled = false;
                core.Settings.IsStatusBarEnabled = false;
                core.Settings.IsZoomControlEnabled = false;
                core.Settings.IsPinchZoomEnabled = false;
                core.Settings.IsSwipeNavigationEnabled = false;
                core.Settings.AreHostObjectsAllowed = false;
                core.SetVirtualHostNameToFolderMapping("app.travel-yolo.local", Path.Combine(Program.Root, @"code\web"),
                    CoreWebView2HostResourceAccessKind.Deny);
                foreach (string sub in new [] { "photos", "thumbs" })
                    core.SetVirtualHostNameToFolderMapping(sub + ".travel-yolo.local", Path.Combine(album.Root, sub),
                        CoreWebView2HostResourceAccessKind.DenyCors);
                core.NavigationStarting += (s, e) => { e.Cancel = e.Uri != AppUrl; };
                core.NewWindowRequested += (s, e) => { e.Handled = true; };
                core.WebMessageReceived += Receive;
#if TEST
                await InstallIntroProbe(core);
                core.NavigationCompleted += RunTests;
#endif
                core.Navigate(AppUrl);
            }
            catch (Exception ex)
            {
#if TEST
                File.WriteAllText(Path.Combine(Program.Root, @".build\error.txt"), ex.ToString());
#else
                MessageBox.Show("请确认 code 文件夹完整且已安装 Microsoft Edge WebView2 运行时。\n" + ex.Message, Text);
#endif
                Close();
            }
        }

        void Send(object message)
        {
            if (!web.IsDisposed) web.CoreWebView2.PostWebMessageAsJson(Library.Serializer().Serialize(message));
        }
        void Sync(ImportReport report = null, string result = null)
        {
            Send(new { type = "library", photos = album.Photos, report, result });
        }
        async void Receive(object sender, CoreWebView2WebMessageReceivedEventArgs e)
        {
            if (e.Source != AppUrl || importing) return;
            try
            {
                Request r = Library.Serializer().Deserialize<Request>(e.WebMessageAsJson);
                switch (r.op)
                {
                    case "init": Sync(); break;
                    case "fullscreen": ToggleFullScreen(); break;
                    case "backup": case "recover": await Transfer(r.op=="backup"); break;
                    case "purge": album.ChangeMany(new[]{r.id},"purge"); Sync(); break;
                    case "batchRemove": case "batchRestore": case "batchPurge":
                        string action=r.op=="batchRemove"?"remove":r.op=="batchRestore"?"restore":"purge";
                        string verb=action=="remove"?"移除":action=="restore"?"恢复":"彻底删除";
                        importing=true;
                        try
                        {
                            Send(new {type="progress",done=0,total=0,label="正在"+verb});
                            await Task.Run(()=>album.ChangeMany(r.ids,action));
                        }
                        catch { Sync(); throw; }
                        finally { importing=false; }
                        Sync(null,"已"+verb+" "+r.ids.Length+" 个文件");
                        break;
                    case "import":
                        r.city.Validate();
                        string[] files;
#if TEST
                        files = TestFiles();
#else
                        using (var dialog = new OpenFileDialog
                        {
                            Title = "导入到「" + r.city.name + "」",
                            Filter = "照片和视频|*.jpg;*.jpeg;*.png;*.webp;*.bmp;*.gif;*.mp4;*.mov;*.m4v;*.webm|照片|*.jpg;*.jpeg;*.png;*.webp;*.bmp;*.gif|视频|*.mp4;*.mov;*.m4v;*.webm",
                            Multiselect = true, RestoreDirectory = true
                        })
                        {
                            if (dialog.ShowDialog(this) != DialogResult.OK) return;
                            files = dialog.FileNames;
                        }
#endif
                        importing = true;
                        Send(new { type = "progress", done = 0, total = files.Length });
                        var progress = new Progress<int>(n => Send(new { type = "progress", done = n, total = files.Length }));
                        ImportReport result;
                        try
                        {
                            result = await Task.Run(() => album.Import(r.city, files, (n, total) => {
                                if (n == total || n % Math.Max(1, total / 100) == 0)
                                    ((IProgress<int>)progress).Report(n);
                            }));
                        }
                        finally { importing = false; }
                        Sync(result);
                        break;
                    case "favorite": case "remove": case "restore":
                        album.Change(r.id, r.op);
                        Sync();
                        break;
                    case "folder":
                        Process.Start(new ProcessStartInfo { FileName = album.Root, UseShellExecute = true });
                        break;
                    case "reveal":
                        var file = album.SafePath(album.Find(r.id).file);
                        if (!File.Exists(file)) throw new FileNotFoundException("找不到该照片，请重新导入。");
                        Process.Start("explorer.exe", "/select,\"" + file + "\"");
                        break;
                }
            }
            catch (Exception ex) { Send(new { type = "error", message = ex.Message }); }
        }
    }
}
