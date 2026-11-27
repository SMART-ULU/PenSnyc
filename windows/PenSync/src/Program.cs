using System;
using System.IO;
using System.Linq;
using System.Threading;
using System.Windows;
using System.Windows.Threading;

namespace PenSync
{
    public static class Program
    {
        private const string MutexName = @"Local\PenSync_SingleInstance_v9";
        private const string ShowEventName = @"Local\PenSync_Show_v9";
        private const string OpenFileEventName = @"Local\PenSync_Open_v9";

        [STAThread]
        public static int Main(string[] args)
        {
            bool dock = args.Any(a => a.Equals("/dock", StringComparison.OrdinalIgnoreCase));
            string fileArg = args.FirstOrDefault(a => a.EndsWith(".pensync", StringComparison.OrdinalIgnoreCase) && File.Exists(a));

            using var mutex = new Mutex(true, MutexName, out bool created);
            if (!created)
            {
                // Proqram artıq açıqdır: ona "qələmi aç" (və ya "faylı aç") siqnalı göndər
                try
                {
                    if (fileArg != null)
                    {
                        File.WriteAllText(Path.Combine(AppInfo.DataDir, "open.txt"), fileArg);
                        EventWaitHandle.OpenExisting(OpenFileEventName).Set();
                    }
                    else if (!dock) EventWaitHandle.OpenExisting(ShowEventName).Set();
                }
                catch { }
                return 0;
            }

            var showEvt = new EventWaitHandle(false, EventResetMode.AutoReset, ShowEventName);
            var openEvt = new EventWaitHandle(false, EventResetMode.AutoReset, OpenFileEventName);

            var app = new Application { ShutdownMode = ShutdownMode.OnExplicitShutdown };
            app.DispatcherUnhandledException += (s, e) =>
            {
                Log.Error("UI", e.Exception);
                try
                {
                    MessageBox.Show("Xəta baş verdi, lakin proqram bağlanmadı:\n\n" + e.Exception.Message, "PenSync",
                        MessageBoxButton.OK, MessageBoxImage.Warning);
                }
                catch { }
                e.Handled = true;
            };
            AppDomain.CurrentDomain.UnhandledException += (s, e) => { if (e.ExceptionObject is Exception ex) Log.Error("Fatal", ex); };
            System.Threading.Tasks.TaskScheduler.UnobservedTaskException += (s, e) => { Log.Error("Task", e.Exception); e.SetObserved(); };

            var ctl = new AppController();
            app.Startup += (s, e) =>
            {
                try
                {
                    ctl.Start(dock || fileArg != null);
                    if (fileArg != null) { ctl.ShowBoard(); ctl.OpenProjectFile(fileArg); }
                }
                catch (Exception ex)
                {
                    Log.Error("Start", ex);
                    MessageBox.Show("Proqram başlamadı:\n\n" + ex.Message + "\n\nƏtraflı: %LOCALAPPDATA%\\PenSync\\xeta.log", "PenSync",
                        MessageBoxButton.OK, MessageBoxImage.Error);
                    app.Shutdown(2);
                }
            };

            // İkinci açılışdan gələn siqnalları gözləyən fon axını
            var listener = new Thread(() =>
            {
                var handles = new WaitHandle[] { showEvt, openEvt };
                while (true)
                {
                    int i = WaitHandle.WaitAny(handles);
                    var d = app.Dispatcher;
                    if (d.HasShutdownStarted) return;
                    if (i == 0) d.BeginInvoke(new Action(ctl.ShowBoard));
                    else d.BeginInvoke(new Action(() =>
                    {
                        try
                        {
                            var f = File.ReadAllText(Path.Combine(AppInfo.DataDir, "open.txt")).Trim();
                            ctl.ShowBoard();
                            ctl.OpenProjectFile(f);
                        }
                        catch (Exception ex) { Log.Error("OpenSignal", ex); }
                    }));
                }
            }) { IsBackground = true, Name = "PenSync signal listener" };
            listener.Start();

            int code = app.Run();
            GC.KeepAlive(mutex);
            return code;
        }
    }
}
