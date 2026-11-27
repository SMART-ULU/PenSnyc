using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Net.Http;
using System.Text;
using System.Text.Json;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Ink;
using System.Windows.Media;
using WinInk = Windows.UI.Input.Inking;

namespace PenSync
{
    public sealed class HandwritingResult
    {
        public readonly List<TextBox> Created = new List<TextBox>();
        public readonly List<string> Diagnostics = new List<string>();
        public string Engine = "";
    }

    /// <summary>Əl yazısını çap mətninə çevirir: internetlə (Google) və ya Windows-un oflayn tanıyıcısı ilə.</summary>
    public static class Handwriting
    {
        private static readonly HttpClient Http = new HttpClient { Timeout = TimeSpan.FromSeconds(8) };

        private sealed class InkLine
        {
            public readonly List<Stroke> Strokes = new List<Stroke>();
            public Rect Bounds = Rect.Empty;
        }

        public static async Task<HandwritingResult> ConvertAsync(Board board, List<Stroke> strokes, bool online)
        {
            var res = new HandwritingResult();
            var engines = new HashSet<string>();
            var lines = GroupLines(strokes);
            board.Cur.Undo.BeginGroup();
            try
            {
                foreach (var ln in lines)
                {
                    string text = null;
                    if (online)
                    {
                        text = await RecognizeOnline(ln, "az", res);
                        if (string.IsNullOrWhiteSpace(text)) text = await RecognizeOnline(ln, "en", res);
                        if (!string.IsNullOrWhiteSpace(text)) engines.Add("internet");
                    }
                    if (string.IsNullOrWhiteSpace(text))
                    {
                        text = await RecognizeOffline(ln, res);
                        if (!string.IsNullOrWhiteSpace(text)) engines.Add("Windows");
                    }
                    if (string.IsNullOrWhiteSpace(text)) continue;

                    var color = ln.Strokes[0].DrawingAttributes.Color;
                    double fs = Math.Max(20, Math.Min(72, Math.Round(ln.Bounds.Height * 0.7)));
                    // Yalnız tanınan sətrin əl yazısını sil
                    board.Ink.Strokes.Remove(new StrokeCollection(ln.Strokes.Where(s => board.Ink.Strokes.Contains(s))));
                    var tb = board.CreateText(new Point(ln.Bounds.X, ln.Bounds.Y - fs * 0.15), text.Trim(), fs, color, false);
                    res.Created.Add(tb);
                }
            }
            catch (Exception ex)
            {
                res.Diagnostics.Add("Daxili xəta: " + ex.Message);
                Log.Error("Handwriting", ex);
            }
            finally
            {
                board.Cur.Undo.EndGroup();
            }
            res.Engine = string.Join(" + ", engines);
            return res;
        }

        /// <summary>Xətləri şaquli üst-üstə düşməyə görə sətirlərə bölür.</summary>
        private static List<InkLine> GroupLines(List<Stroke> strokes)
        {
            var items = strokes.Where(s => s.StylusPoints.Count > 0).Select(s => (s, b: s.GetBounds())).OrderBy(x => x.b.Top).ToList();
            var lines = new List<InkLine>();
            InkLine cur = null;
            foreach (var (s, b) in items)
            {
                bool merge = false;
                if (cur != null)
                {
                    double gap = b.Top - cur.Bounds.Bottom;
                    double reference = Math.Max(b.Height, cur.Bounds.Height);
                    merge = gap <= 0.35 * reference;
                }
                if (!merge) { cur = new InkLine(); lines.Add(cur); }
                cur.Strokes.Add(s);
                cur.Bounds = cur.Bounds.IsEmpty ? b : Rect.Union(cur.Bounds, b);
            }
            // Hər sətirdə xətləri yazılış (soldan sağa) sırasına salaq
            foreach (var l in lines) l.Strokes.Sort((a, c) => strokes.IndexOf(a).CompareTo(strokes.IndexOf(c)));
            return lines;
        }

        // ------------------------------------------------------------------
        private static async Task<string> RecognizeOnline(InkLine ln, string lang, HandwritingResult res)
        {
            try
            {
                var inv = CultureInfo.InvariantCulture;
                double minX = ln.Bounds.X, minY = ln.Bounds.Y;
                var sb = new StringBuilder();
                sb.Append("{\"options\":\"enable_pre_space\",\"requests\":[{\"writing_guide\":{\"writing_area_width\":")
                  .Append(Math.Max(10, (int)Math.Ceiling(ln.Bounds.Width))).Append(",\"writing_area_height\":")
                  .Append(Math.Max(10, (int)Math.Ceiling(ln.Bounds.Height))).Append("},\"ink\":[");
                bool firstStroke = true;
                foreach (var s in ln.Strokes)
                {
                    var pts = s.StylusPoints.Select(p => p.ToPoint()).ToList();
                    if (pts.Count == 1) pts.Add(new Point(pts[0].X + 0.6, pts[0].Y + 0.6));
                    if (!firstStroke) sb.Append(',');
                    firstStroke = false;
                    sb.Append("[[").Append(string.Join(",", pts.Select(p => (p.X - minX).ToString("0.#", inv))))
                      .Append("],[").Append(string.Join(",", pts.Select(p => (p.Y - minY).ToString("0.#", inv))))
                      .Append("],[").Append(string.Join(",", pts.Select((p, i) => (i * 15).ToString(inv)))).Append("]]");
                }
                sb.Append("],\"language\":\"").Append(lang).Append("\"}]}");

                using var req = new HttpRequestMessage(HttpMethod.Post, "https://inputtools.google.com/request?ime=handwriting&app=mobilesearch&cs=1&oe=UTF-8")
                {
                    Content = new StringContent(sb.ToString(), Encoding.UTF8, "application/json")
                };
                req.Headers.UserAgent.ParseAdd("Mozilla/5.0");
                using var resp = await Http.SendAsync(req);
                var json = await resp.Content.ReadAsStringAsync();
                using var doc = JsonDocument.Parse(json);
                var root = doc.RootElement;
                if (root.ValueKind == JsonValueKind.Array && root.GetArrayLength() > 1 && root[0].GetString() == "SUCCESS")
                {
                    var cands = root[1][0][1];
                    if (cands.ValueKind == JsonValueKind.Array && cands.GetArrayLength() > 0) return cands[0].GetString();
                }
                return null;
            }
            catch (Exception ex)
            {
                res.Diagnostics.Add($"İnternetlə tanıma ({lang}): {ex.Message}");
                return null;
            }
        }

        private static async Task<string> RecognizeOffline(InkLine ln, HandwritingResult res)
        {
            try
            {
                var container = new WinInk.InkStrokeContainer();
                var builder = new WinInk.InkStrokeBuilder();
                foreach (var s in ln.Strokes)
                {
                    var pts = s.StylusPoints.Select(p => new Windows.Foundation.Point(p.X, p.Y)).ToList();
                    if (pts.Count == 1) pts.Add(new Windows.Foundation.Point(pts[0].X + 0.6, pts[0].Y + 0.6));
                    container.AddStroke(builder.CreateStroke(pts));
                }
                var rc = new WinInk.InkRecognizerContainer();
                var recs = rc.GetRecognizers();
                if (recs.Count == 0)
                {
                    res.Diagnostics.Add("Windows tanıyıcısı: sistemdə əl yazısı dil paketi quraşdırılmayıb.");
                    return null;
                }
                var pick = recs.FirstOrDefault(r => r.Name.Contains("Azer", StringComparison.OrdinalIgnoreCase))
                        ?? recs.FirstOrDefault(r => r.Name.Contains("Türk", StringComparison.OrdinalIgnoreCase) || r.Name.Contains("Turk", StringComparison.OrdinalIgnoreCase))
                        ?? recs.FirstOrDefault(r => r.Name.Contains("English", StringComparison.OrdinalIgnoreCase));
                if (pick != null) rc.SetDefaultRecognizer(pick);
                var task = rc.RecognizeAsync(container, WinInk.InkRecognitionTarget.All).AsTask();
                if (await Task.WhenAny(task, Task.Delay(8000)) != task)
                {
                    res.Diagnostics.Add("Windows tanıyıcısı: cavab vaxtında gəlmədi.");
                    return null;
                }
                var words = task.Result.Select(r => r.GetTextCandidates().FirstOrDefault()).Where(w => !string.IsNullOrWhiteSpace(w));
                return string.Join(" ", words).Trim();
            }
            catch (Exception ex)
            {
                res.Diagnostics.Add("Windows tanıyıcısı: " + ex.Message);
                return null;
            }
        }
    }
}
