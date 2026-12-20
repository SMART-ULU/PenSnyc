using System;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using Microsoft.Win32;

namespace PenSync
{
    /// <summary>
    /// 90 günlük sınaq və cihaza bağlı lisenziya. Pulsuz səviyyə: yazı, PDF, səhifələr.
    /// Açar kriptoqrafik imza ilə qorunur (ECDSA P-256) və yalnız bu cihazda işləyir.
    /// Qeyd: istifadəçinin öz cihazındakı sayğac mütləq qırılmaz deyil — ağlabatan səviyyədə qorunur.
    /// </summary>
    internal static class License
    {
        private const int TrialDays = 90;
        // İctimai açar (gizli açar müəllifdədir; bununla yalnız yoxlama olur, açar yaradıla bilmir)
        private const string PubX = "dcPmf7qg0gtM78EGBI4mjjRYCnbsz72-hN2hECQPbxE";
        private const string PubY = "kBXx8KWf7N0FIYaD4HpaoEMEgDbe34jx6viSzziu5Fk";

        private static string File(string n) => Path.Combine(AppInfo.DataDir, n);
        private static string Read(string n) { try { return System.IO.File.Exists(File(n)) ? System.IO.File.ReadAllText(File(n)).Trim() : null; } catch { return null; } }
        private static void Write(string n, string v) { try { System.IO.File.WriteAllText(File(n), v); } catch { } }

        private static byte[] B64UrlDec(string s)
        {
            s = new string((s ?? "").Where(c => char.IsLetterOrDigit(c) || c == '-' || c == '_').ToArray()).Replace('-', '+').Replace('_', '/');
            switch (s.Length % 4) { case 2: s += "=="; break; case 3: s += "="; break; }
            return Convert.FromBase64String(s);
        }
        private static string Norm(string s) => new string((s ?? "").ToUpperInvariant().Where(char.IsLetterOrDigit).ToArray());

        // ---- cihaz kodu: Windows quraşdırmasına bağlı, sabit qalır
        private static string _device;
        public static string DeviceCode
        {
            get
            {
                if (_device != null) return _device;
                string raw = null;
                try { raw = Registry.GetValue(@"HKEY_LOCAL_MACHINE\SOFTWARE\Microsoft\Cryptography", "MachineGuid", null) as string; } catch { }
                if (string.IsNullOrWhiteSpace(raw)) { raw = Read("device.dat"); if (string.IsNullOrWhiteSpace(raw)) { raw = Guid.NewGuid().ToString(); Write("device.dat", raw); } }
                using var sha = SHA256.Create();
                var h = sha.ComputeHash(Encoding.UTF8.GetBytes("pensync:" + raw));
                _device = Base32(h, 24);
                return _device;
            }
        }
        public static string DevicePretty => string.Join("-", Enumerable.Range(0, (DeviceCode.Length + 3) / 4).Select(i => DeviceCode.Substring(i * 4, Math.Min(4, DeviceCode.Length - i * 4))));

        private static string Base32(byte[] data, int len)
        {
            const string A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
            var sb = new StringBuilder(); int bits = 0, val = 0;
            foreach (var b in data) { val = (val << 8) | b; bits += 8; while (bits >= 5) { sb.Append(A[(val >> (bits - 5)) & 31]); bits -= 5; if (sb.Length >= len) return sb.ToString(); } }
            return sb.ToString();
        }

        // ---- sınaq sayğacı (saatın geri çevrilməsinə qarşı sadə qoruma)
        public static int DaysLeft()
        {
            var startStr = Read("trial.dat");
            DateTime start;
            if (startStr == null || !DateTime.TryParse(startStr, System.Globalization.CultureInfo.InvariantCulture, System.Globalization.DateTimeStyles.None, out start)) { start = DateTime.UtcNow.Date; Write("trial.dat", start.ToString("yyyy-MM-dd")); }
            long nowTicks = DateTime.UtcNow.Ticks;
            long seen = long.TryParse(Read("seen.dat"), out var sv) ? sv : nowTicks;
            if (nowTicks < seen) nowTicks = seen; else Write("seen.dat", nowTicks.ToString()); // saat geri çevrilsə sınaq uzanmır
            int used = (int)((new DateTime(nowTicks, DateTimeKind.Utc).Date - start.Date).TotalDays);
            return Math.Max(0, TrialDays - used);
        }

        // ---- açar yoxlaması
        private static bool? _licensed;
        private static bool Verify(string key)
        {
            try
            {
                var e = B64UrlDec(key);
                if (e.Length < 3 || e[0] != 1) return false;
                int plen = e[1];
                var payload = e.Skip(2).Take(plen).ToArray();
                var sig = e.Skip(2 + plen).ToArray();
                var ec = ECDsa.Create(new ECParameters { Curve = ECCurve.NamedCurves.nistP256, Q = new ECPoint { X = B64UrlDec(PubX), Y = B64UrlDec(PubY) } });
                // ECDsa.VerifyData onsuz da imzanı raw r‖s (IEEE P1363) formatında gözləyir — generator da bu formatı verir
                if (!ec.VerifyData(payload, sig, HashAlgorithmName.SHA256)) return false;
                using var doc = System.Text.Json.JsonDocument.Parse(Encoding.UTF8.GetString(payload));
                return Norm(doc.RootElement.GetProperty("d").GetString()) == DeviceCode;
            }
            catch { return false; }
        }

        public static bool Licensed
        {
            get { if (_licensed == null) _licensed = Verify(Read("license.dat") ?? ""); return _licensed.Value; }
        }
        public static bool Allowed => Licensed || DaysLeft() > 0;

        public static bool Activate(string key)
        {
            if (!Verify(key)) return false;
            Write("license.dat", (key ?? "").Trim());
            _licensed = true;
            return true;
        }

        // ---- lisenziya pəncərəsi
        public static void ShowPanel(string lockedFeature = null)
        {
            var owner = Application.Current?.Windows.Cast<Window>().FirstOrDefault(w => w.IsActive)
                        ?? Application.Current?.Windows.Cast<Window>().FirstOrDefault(w => w.IsVisible);
            SolidColorBrush Hex(string h) => new SolidColorBrush((Color)ColorConverter.ConvertFromString(h));

            var win = new Window
            {
                Title = Lang.T("PenSync — Lisenziya"),
                Width = 460, SizeToContent = SizeToContent.Height, ResizeMode = ResizeMode.NoResize,
                WindowStartupLocation = owner != null ? WindowStartupLocation.CenterOwner : WindowStartupLocation.CenterScreen,
                Owner = owner, Background = Hex("#1E1E1E"), Foreground = Brushes.White
            };
            var p = new StackPanel { Margin = new Thickness(22) };
            TextBlock Lbl(string t, double sz = 13, bool bold = false) => new TextBlock { Text = Lang.T(t), FontSize = sz, FontWeight = bold ? FontWeights.Bold : FontWeights.Normal, Foreground = Brushes.White, TextWrapping = TextWrapping.Wrap, Margin = new Thickness(0, 0, 0, 8) };

            p.Children.Add(new TextBlock { Text = "🔑 " + Lang.T("Lisenziya"), FontSize = 18, FontWeight = FontWeights.Bold, Foreground = Brushes.White, Margin = new Thickness(0, 0, 0, 12) });

            string statusText;
            if (Licensed) statusText = "✅ " + Lang.T("Lisenziya aktivdir — bütün funksiyalar açıqdır.");
            else { int d = DaysLeft(); statusText = d > 0 ? "⏳ " + Lang.T("Sınaq müddəti") + ": " + d + " " + Lang.T("gün qalıb") + "." : "🔒 " + Lang.T("Sınaq müddəti bitib. Pulsuz: yazı, PDF, səhifələr. Qalanları açmaq üçün açar daxil edin."); }
            p.Children.Add(new TextBlock { Text = statusText, FontSize = 14, FontWeight = FontWeights.SemiBold, Foreground = Licensed ? Hex("#34D399") : Hex("#FCD34D"), TextWrapping = TextWrapping.Wrap, Margin = new Thickness(0, 0, 0, 14) });

            p.Children.Add(Lbl("Pulsuz funksiyalar: Yazı (qələm, fırçalar, marker, pozan) · PDF və PowerPoint · Səhifələr və saxlama."));

            if (!Licensed)
            {
                p.Children.Add(new Separator { Margin = new Thickness(0, 6, 0, 10) });
                p.Children.Add(Lbl("Cihaz kodu — bu kodu müəllifə göndərin, aldığınız açarı aşağı yapışdırın:", 12));
                var code = new TextBox { Text = DevicePretty, IsReadOnly = true, FontFamily = new FontFamily("Consolas"), FontSize = 13, Background = Hex("#2A2A2A"), Foreground = Brushes.White, BorderThickness = new Thickness(1), BorderBrush = Hex("#444"), Padding = new Thickness(6), Margin = new Thickness(0, 0, 0, 6) };
                code.GotFocus += (s, e) => code.SelectAll();
                p.Children.Add(code);
                var copy = new Button { Content = "📋 " + Lang.T("Kodu kopyala"), Padding = new Thickness(8, 4, 8, 4), HorizontalAlignment = HorizontalAlignment.Left, Margin = new Thickness(0, 0, 0, 14) };
                copy.Click += (s, e) => { try { Clipboard.SetText(DevicePretty); copy.Content = "✔ " + Lang.T("Kopyalandı"); } catch { } };
                p.Children.Add(copy);

                p.Children.Add(Lbl("Açar:", 12));
                var keyBox = new TextBox { AcceptsReturn = true, TextWrapping = TextWrapping.Wrap, Height = 70, FontFamily = new FontFamily("Consolas"), FontSize = 12, Background = Hex("#2A2A2A"), Foreground = Brushes.White, BorderThickness = new Thickness(1), BorderBrush = Hex("#444"), Padding = new Thickness(6), Margin = new Thickness(0, 0, 0, 10) };
                p.Children.Add(keyBox);
                var apply = new Button { Content = "✔ " + Lang.T("Təsdiq et"), Padding = new Thickness(14, 6, 14, 6), HorizontalAlignment = HorizontalAlignment.Left, Background = Hex("#2563EB"), Foreground = Brushes.White, BorderThickness = new Thickness(0), FontWeight = FontWeights.Bold };
                apply.Click += (s, e) =>
                {
                    if (Activate(keyBox.Text)) { MessageBox.Show(win, Lang.T("Lisenziya aktivləşdi! Bütün funksiyalar açıqdır."), "PenSync", MessageBoxButton.OK, MessageBoxImage.Information); win.Close(); }
                    else MessageBox.Show(win, Lang.T("Açar yanlışdır və ya bu cihaz üçün deyil."), "PenSync", MessageBoxButton.OK, MessageBoxImage.Warning);
                };
                p.Children.Add(apply);
            }

            win.Content = new ScrollViewer { Content = p, VerticalScrollBarVisibility = ScrollBarVisibility.Auto, MaxHeight = SystemParameters.PrimaryScreenHeight - 80 };
            try { win.ShowDialog(); } catch (Exception ex) { Log.Error("License", ex); }
        }
    }
}
