using System;
using System.Collections.Generic;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace PenSync
{
    /// <summary>
    /// İnterfeys dili (az / en / ru). Tərcümələr i18n.json-dadır (Android versiyası ilə ortaq fayl).
    /// Açar — Azərbaycanca mətnin özüdür; tərcümə tapılmasa mətn olduğu kimi qalır.
    /// </summary>
    public static class Lang
    {
        public static string Current { get; private set; } = "az";
        private static Dictionary<string, string> _dict = new Dictionary<string, string>();
        private static readonly Regex Num = new Regex(@"\d+(?:[.,]\d+)?", RegexOptions.Compiled);

        public static void Load(string lang)
        {
            Current = string.IsNullOrEmpty(lang) ? "az" : lang;
            _dict = new Dictionary<string, string>();
            if (Current == "az") return;
            try
            {
                using var s = typeof(Lang).Assembly.GetManifestResourceStream("PenSync.i18n.json");
                if (s == null) return;
                using var doc = JsonDocument.Parse(s);
                if (doc.RootElement.TryGetProperty(Current, out var d))
                    foreach (var p in d.EnumerateObject()) _dict[p.Name] = p.Value.GetString();
            }
            catch (Exception ex) { Log.Error("Lang.Load", ex); }
        }

        public static string T(string s)
        {
            if (Current == "az" || string.IsNullOrEmpty(s)) return s;
            string core = s.Trim();
            if (core.Length == 0) return s;
            int i = s.IndexOf(core, StringComparison.Ordinal);
            string pre = s.Substring(0, i), post = s.Substring(i + core.Length);
            if (_dict.TryGetValue(core, out var v)) return pre + v + post;
            // Rəqəmli mətnlər: "Səhifə 3 / 5" → açar "Səhifə {0} / {1}"
            var nums = new List<string>();
            string key = Num.Replace(core, m => { nums.Add(m.Value); return "{" + (nums.Count - 1) + "}"; });
            if (nums.Count > 0 && _dict.TryGetValue(key, out var f))
                return pre + Regex.Replace(f, @"\{(\d+)\}", m => { int k = int.Parse(m.Groups[1].Value); return k < nums.Count ? nums[k] : m.Value; }) + post;
            return s;
        }
    }
}
