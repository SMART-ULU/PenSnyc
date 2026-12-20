using System;
using System.IO;
using System.Text.Json;
using Microsoft.Win32;

namespace PenSync
{
    internal static class AppInfo
    {
        public const string Version = "9.9.1";
        /// <summary>GitHub Actions yığım zamanı reponun adı ilə əvəz edir (owner/repo).</summary>
        public const string UpdateRepo = "__PENSYNC_REPO__";
        /// <summary>Rəylər bu ünvana gəlir (boşdursa düymə xəbərdarlıq göstərir).</summary>
        public const string FeedbackEmail = "lbagirov83@gmail.com";
        /// <summary>İstəyə görə: Google Form linki (boşdursa menyuda görünmür).</summary>
        public const string FeedbackForm = "";
        public const string Name = "PenSync";
        public static string DataDir
        {
            get
            {
                var d = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "PenSync");
                Directory.CreateDirectory(d);
                return d;
            }
        }
        public static string ExePath => Environment.ProcessPath ?? Path.Combine(AppContext.BaseDirectory, "PenSync.exe");
    }

    internal static class Log
    {
        private static readonly object _lock = new object();
        public static void Error(string where, Exception ex)
        {
            try
            {
                lock (_lock)
                {
                    File.AppendAllText(Path.Combine(AppInfo.DataDir, "xeta.log"),
                        $"[{DateTime.Now:yyyy-MM-dd HH:mm:ss}] {where}: {ex}{Environment.NewLine}");
                }
            }
            catch { }
        }
        public static void Info(string msg)
        {
            try
            {
                lock (_lock)
                {
                    File.AppendAllText(Path.Combine(AppInfo.DataDir, "xeta.log"),
                        $"[{DateTime.Now:yyyy-MM-dd HH:mm:ss}] {msg}{Environment.NewLine}");
                }
            }
            catch { }
        }
    }

    /// <summary>İstifadəçi ayarları — %LOCALAPPDATA%\PenSync\settings.json</summary>
    public sealed class Settings
    {
        public string PenColor { get; set; } = "#FF3B30";
        public double Thickness { get; set; } = 4;
        public bool ShowAngles { get; set; } = true;
        public bool ToolbarVertical { get; set; } = false;
        public double ToolbarX { get; set; } = double.NaN;
        public double ToolbarY { get; set; } = double.NaN;
        public int DockX { get; set; } = int.MinValue;
        public int DockY { get; set; } = int.MinValue;
        public bool OnlineHandwriting { get; set; } = true;
        public bool HideToolbarInRecording { get; set; } = true;
        public bool RecordMicrophone { get; set; } = true;
        public bool RecordCursor { get; set; } = true;
        public bool PenOnly { get; set; } = false;
        public bool RulerSnap { get; set; } = true;
        public bool AutoSaveBoard { get; set; } = true;
        public bool LargeButtons { get; set; } = false;
        public bool ShowThickness { get; set; } = true;   // qalınlıq (ölçü) göstəricisi görünsün
        public bool ThicknessAtEnd { get; set; } = false; // ölçü göstəricisi panelin sonunda olsun
        public bool ShowPageStrip { get; set; } = false;
        public string Brush { get; set; } = "pen";
        public double Opacity { get; set; } = 1.0;
        public System.Collections.Generic.List<string> RecentColors { get; set; } = new System.Collections.Generic.List<string>();
        // Paneldə birbaşa görünən 6 sabit rəng (dəyişdirilə bilər) — qələm və fon üçün ayrı
        public System.Collections.Generic.List<string> QuickColors { get; set; } =
            new System.Collections.Generic.List<string> { "#FF3B30", "#FF9500", "#FFCC00", "#34C759", "#007AFF", "#5856D6" };
        public System.Collections.Generic.List<string> BgQuickColors { get; set; } =
            new System.Collections.Generic.List<string> { "#FFFFFF", "#111111", "#0B2545", "#0B3D2E", "#3A2E12", "#1E1E1E" };
        public bool HoldToLine { get; set; } = true;
        public bool Recognize { get; set; } = false;
        public bool GridSnap { get; set; } = true;
        public string Language { get; set; } = "az";
        public DateTime LastUpdateCheck { get; set; } = DateTime.MinValue;
        public string RecordFolder { get; set; } = "";
        public double EraserSize { get; set; } = 28;
        public int EraseMode { get; set; } = 0;   // 0 = nöqtəvi, 1 = bütöv xətt, 2 = sahə
        public double BgScale { get; set; } = 1.0;
        public string BgColor { get; set; } = "";   // boş = fonun öz rəngi
        public bool YieldToOtherApps { get; set; } = false;   // başqa proqram aktiv olanda PenSync arxaya keçsin
        public System.Collections.Generic.List<string> ToolbarHidden { get; set; } = new();
        public System.Collections.Generic.List<string> ToolbarOrder { get; set; } = new();

        private static string FilePath => Path.Combine(AppInfo.DataDir, "settings.json");
        private static readonly JsonSerializerOptions Opts = new JsonSerializerOptions { WriteIndented = true, AllowTrailingCommas = true, NumberHandling = System.Text.Json.Serialization.JsonNumberHandling.AllowNamedFloatingPointLiterals };

        public static Settings Load()
        {
            try
            {
                if (File.Exists(FilePath))
                    return JsonSerializer.Deserialize<Settings>(File.ReadAllText(FilePath), Opts) ?? new Settings();
            }
            catch (Exception ex) { Log.Error("Settings.Load", ex); }
            return new Settings();
        }

        public void Save()
        {
            try { File.WriteAllText(FilePath, JsonSerializer.Serialize(this, Opts)); }
            catch (Exception ex) { Log.Error("Settings.Save", ex); }
        }

        public string EffectiveRecordFolder
        {
            get
            {
                var f = string.IsNullOrWhiteSpace(RecordFolder)
                    ? Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Desktop), "PenSync_Qeydler")
                    : RecordFolder;
                Directory.CreateDirectory(f);
                return f;
            }
        }

        // --- Windows ilə birlikdə açılma (HKCU\...\Run) ---
        private const string RunKey = @"Software\Microsoft\Windows\CurrentVersion\Run";

        public static bool StartWithWindows
        {
            get
            {
                try
                {
                    using var k = Registry.CurrentUser.OpenSubKey(RunKey);
                    return k?.GetValue("PenSync") is string;
                }
                catch { return false; }
            }
            set
            {
                try
                {
                    using var k = Registry.CurrentUser.CreateSubKey(RunKey);
                    if (value) k.SetValue("PenSync", $"\"{AppInfo.ExePath}\" /dock");
                    else k.DeleteValue("PenSync", false);
                }
                catch (Exception ex) { Log.Error("StartWithWindows", ex); }
            }
        }
    }
}
