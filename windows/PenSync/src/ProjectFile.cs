using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Windows.Input;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Ink;
using System.Windows.Media;
using System.Windows.Media.Imaging;

namespace PenSync
{
    /// <summary>
    /// .pensync layihə faylı (ZIP): manifest.json + hər səhifə üçün xətlər (ISF) + şəkillər.
    /// </summary>
    public static class ProjectFile
    {
        public sealed class Manifest
        {
            public string App { get; set; } = "PenSync";
            public string Version { get; set; } = AppInfo.Version;
            public List<PageDto> Pages { get; set; } = new List<PageDto>();
        }

        public sealed class PageDto
        {
            public string Background { get; set; }
            public string Strokes { get; set; }
            public List<ElementDto> Elements { get; set; } = new List<ElementDto>();
        }

        public sealed class ElementDto
        {
            public string Type { get; set; }       // shape | text | note | image
            public double X { get; set; }
            public double Y { get; set; }
            public double W { get; set; }
            public double H { get; set; }
            public ShapeState Shape { get; set; }
            public string Text { get; set; }
            public double FontSize { get; set; }
            public string Color { get; set; }
            public string Image { get; set; }
        }

        private static readonly JsonSerializerOptions Opts = new JsonSerializerOptions { WriteIndented = true };

        public static void SaveLegacyZip(Board board, string path)
        {
            board.Ink.Select(new StrokeCollection());
            var man = new Manifest();
            string tmp = path + ".tmp";
            using (var fs = new FileStream(tmp, FileMode.Create, FileAccess.Write))
            using (var zip = new ZipArchive(fs, ZipArchiveMode.Create))
            {
                int imgN = 0;
                for (int i = 0; i < board.Pages.Count; i++)
                {
                    var p = board.Pages[i];
                    var dto = new PageDto { Background = p.Bg.ToString() };
                    if (p.Strokes.Count > 0)
                    {
                        dto.Strokes = $"page{i + 1}.isf";
                        using var es = zip.CreateEntry(dto.Strokes, CompressionLevel.Optimal).Open();
                        p.Strokes.Save(es, true);
                    }
                    foreach (var el in board.ElementsOf(p))
                    {
                        var r = Bounds(el);
                        var e = new ElementDto { X = r.X, Y = r.Y, W = r.Width, H = r.Height };
                        switch (el)
                        {
                            case ShapeElement sh:
                                e.Type = "shape"; e.Shape = sh.GetState();
                                break;
                            case TextBox tb:
                                e.Type = Board.IsNote(tb) ? "note" : "text";
                                e.Text = tb.Text; e.FontSize = tb.FontSize;
                                e.Color = (tb.Foreground as SolidColorBrush)?.Color.ToString(CultureInfo.InvariantCulture);
                                break;
                            case Image img:
                                e.Type = "image";
                                var bytes = img.Tag as byte[] ?? (img.Source is BitmapSource bs ? AppController.EncodePng(bs) : null);
                                if (bytes == null) continue;
                                e.Image = $"img{++imgN}.bin";
                                using (var s = zip.CreateEntry(e.Image, CompressionLevel.NoCompression).Open()) s.Write(bytes, 0, bytes.Length);
                                break;
                            default:
                                continue;
                        }
                        dto.Elements.Add(e);
                    }
                    man.Pages.Add(dto);
                }
                using var ms = zip.CreateEntry("manifest.json").Open();
                JsonSerializer.Serialize(ms, man, Opts);
            }
            File.Move(tmp, path, true);
        }

        private static Rect Bounds(UIElement el)
        {
            double x = InkCanvas.GetLeft(el), y = InkCanvas.GetTop(el);
            if (double.IsNaN(x)) x = 0;
            if (double.IsNaN(y)) y = 0;
            var fe = el as FrameworkElement;
            double w = fe == null ? 0 : (double.IsNaN(fe.Width) ? fe.ActualWidth : fe.Width);
            double h = fe == null ? 0 : (double.IsNaN(fe.Height) ? fe.ActualHeight : fe.Height);
            return new Rect(x, y, w, h);
        }

        private static void LoadLegacyZip(Board board, string path)
        {
            using var zip = ZipFile.OpenRead(path);
            var mEntry = zip.GetEntry("manifest.json") ?? throw new InvalidDataException("Bu fayl PenSync layihəsi deyil.");
            Manifest man;
            using (var s = mEntry.Open()) man = JsonSerializer.Deserialize<Manifest>(s, Opts);
            if (man?.Pages == null) throw new InvalidDataException("Layihə faylı zədələnib.");

            var pages = new List<(BgMode, StrokeCollection, List<UIElement>)>();
            foreach (var p in man.Pages)
            {
                Enum.TryParse(p.Background, out BgMode bg);
                var strokes = new StrokeCollection();
                if (!string.IsNullOrEmpty(p.Strokes) && zip.GetEntry(p.Strokes) is ZipArchiveEntry se)
                {
                    using var ms = new MemoryStream();
                    using (var s = se.Open()) s.CopyTo(ms);
                    ms.Position = 0;
                    strokes = new StrokeCollection(ms);
                }
                var els = new List<UIElement>();
                foreach (var e in p.Elements ?? new List<ElementDto>())
                {
                    UIElement el = null;
                    switch (e.Type)
                    {
                        case "shape" when e.Shape != null:
                            var sh = new ShapeElement();
                            sh.SetState(e.Shape);
                            sh.Width = Math.Max(2, e.W); sh.Height = Math.Max(2, e.H);
                            el = sh;
                            break;
                        case "text":
                        case "note":
                        {
                            // Mətnləri board vasitəsilə yaradırıq ki, eyni davranışa malik olsunlar
                            TextBox tb = e.Type == "note"
                                ? MakeNote(board, e)
                                : MakeText(board, e);
                            el = tb;
                            break;
                        }
                        case "image" when e.Image != null && zip.GetEntry(e.Image) is ZipArchiveEntry ie:
                        {
                            byte[] bytes;
                            using (var ms = new MemoryStream()) { using (var s = ie.Open()) s.CopyTo(ms); bytes = ms.ToArray(); }
                            var bmp = new BitmapImage();
                            bmp.BeginInit();
                            bmp.CacheOption = BitmapCacheOption.OnLoad;
                            bmp.StreamSource = new MemoryStream(bytes);
                            bmp.EndInit();
                            bmp.Freeze();
                            var img = new Image { Source = bmp, Stretch = Stretch.Fill, Width = e.W, Height = e.H, Tag = bytes };
                            RenderOptions.SetBitmapScalingMode(img, BitmapScalingMode.HighQuality);
                            el = img;
                            break;
                        }
                    }
                    if (el == null) continue;
                    InkCanvas.SetLeft(el, e.X);
                    InkCanvas.SetTop(el, e.Y);
                    els.Add(el);
                }
                pages.Add((bg, strokes, els));
            }
            board.ReplaceAll(pages);
        }

        private static TextBox MakeText(Board board, ElementDto e)
        {
            Color c = Colors.Red;
            try { if (e.Color != null) c = (Color)ColorConverter.ConvertFromString(e.Color); } catch { }
            var tb = new TextBox
            {
                Text = e.Text ?? "",
                FontFamily = new FontFamily("Segoe UI"),
                FontSize = e.FontSize > 0 ? e.FontSize : 24,
                FontWeight = FontWeights.SemiBold,
                Foreground = new SolidColorBrush(c),
                Background = Brushes.Transparent,
                BorderBrush = Brushes.DeepSkyBlue,
                BorderThickness = new Thickness(0),
                AcceptsReturn = true,
                MinWidth = 40,
                Padding = new Thickness(2),
                CaretBrush = Brushes.DeepSkyBlue,
            };
            board.WireText(tb);
            return tb;
        }

        private static TextBox MakeNote(Board board, ElementDto e)
        {
            var tb = new TextBox
            {
                Tag = "note",
                Text = e.Text ?? "",
                Width = e.W > 0 ? e.W : 200,
                Height = e.H > 0 ? e.H : 150,
                FontFamily = new FontFamily("Segoe UI"),
                FontSize = e.FontSize > 0 ? e.FontSize : 15,
                Foreground = Brushes.Black,
                Background = new SolidColorBrush(Color.FromRgb(0xFF, 0xF4, 0x9C)),
                BorderBrush = new SolidColorBrush(Color.FromRgb(0xE0, 0xC2, 0x3C)),
                BorderThickness = new Thickness(1),
                Padding = new Thickness(8),
                TextWrapping = TextWrapping.Wrap,
                AcceptsReturn = true,
                VerticalScrollBarVisibility = ScrollBarVisibility.Auto,
                Effect = new System.Windows.Media.Effects.DropShadowEffect { BlurRadius = 8, ShadowDepth = 2, Opacity = 0.35 }
            };
            board.WireText(tb);
            return tb;
        }

        // ==================================================================
        // ORTAQ FORMAT (Windows + Android): JSON
        // {app:"PenSync", format:1, pages:[{bg, items:[stroke|shape|text|image]}]}
        // Koordinatlar DIP / CSS piksel ilə — hər iki platformada eyni ölçü.
        // ==================================================================
        private static readonly string[] BgNames = { "transparent", "white", "black", "chalk", "grid", "lined", "dots", "mm", "iso", "staff", "hand" };

        private static string Hex(Color c) => $"#{c.R:X2}{c.G:X2}{c.B:X2}";

        private static Color ParseColor(string s, Color fallback)
        {
            try { return s == null ? fallback : (Color)ColorConverter.ConvertFromString(s); } catch { return fallback; }
        }

        private static double R1(double v) => Math.Round(v, 1);

        public static void Save(Board board, string path)
        {
            board.Ink.Select(new StrokeCollection());
            string tmp = path + ".tmp";
            using (var fs = new FileStream(tmp, FileMode.Create, FileAccess.Write))
            using (var w = new Utf8JsonWriter(fs))
            {
                w.WriteStartObject();
                w.WriteString("app", "PenSync");
                w.WriteNumber("format", 1);
                w.WriteString("version", AppInfo.Version);
                w.WriteString("platform", "windows");
                w.WriteStartArray("pages");
                foreach (var p in board.Pages)
                {
                    w.WriteStartObject();
                    w.WriteString("bg", BgNames[(int)p.Bg]);
                    w.WriteStartArray("items");
                    foreach (var s in p.Strokes)
                    {
                        var da = s.DrawingAttributes;
                        w.WriteStartObject();
                        w.WriteString("type", "stroke");
                        w.WriteString("tool", da.IsHighlighter ? "marker" : "pen");
                        w.WriteString("color", Hex(da.Color));
                        string brush = BrushKinds.Of(da);
                        if (!da.IsHighlighter && brush != "pen") w.WriteString("brush", brush);
                        if (da.Color.A < 250) w.WriteNumber("opacity", Math.Round(da.Color.A / 255.0, 2));
                        w.WriteNumber("size", R1(da.IsHighlighter ? da.Width / 2.2 : BrushKinds.SizeOf(da)));
                        w.WriteStartArray("pts");
                        foreach (var sp in s.StylusPoints) { w.WriteNumberValue(R1(sp.X)); w.WriteNumberValue(R1(sp.Y)); w.WriteNumberValue(Math.Round(sp.PressureFactor, 2)); }
                        w.WriteEndArray();
                        w.WriteEndObject();
                    }
                    foreach (var el in board.ElementsOf(p))
                    {
                        var r = Bounds(el);
                        switch (el)
                        {
                            case ShapeElement sh:
                                var st = sh.GetState();
                                w.WriteStartObject();
                                w.WriteString("type", "shape"); w.WriteString("kind", st.Kind);
                                w.WriteNumber("x", R1(r.X)); w.WriteNumber("y", R1(r.Y)); w.WriteNumber("w", R1(r.Width)); w.WriteNumber("h", R1(r.Height));
                                w.WriteNumber("depth", R1(st.Depth)); w.WriteNumber("rot", st.Rotate); w.WriteNumber("skew", st.Skew);
                                if (st.Yaw != 0 || st.Pitch != 0) { w.WriteNumber("yaw", st.Yaw); w.WriteNumber("pitch", st.Pitch); }
                                w.WriteString("color", Hex(sh.StrokeColor)); w.WriteNumber("size", st.Thickness);
                                w.WriteBoolean("flipX", st.FlipX); w.WriteBoolean("flipY", st.FlipY); w.WriteBoolean("fill", st.Filled);
                                if (st.Poly != null) { w.WriteStartArray("poly"); foreach (var v in st.Poly) w.WriteNumberValue(v); w.WriteEndArray(); }
                                if (st.Kind == "Funksiya qrafiki") { w.WriteString("expr", st.Expr); w.WriteNumber("xr", st.XRange); }
                                if (st.Kind == "Saat siferblatı") w.WriteString("time", st.Time);
                                w.WriteEndObject();
                                break;
                            case TextBox tb:
                                bool note = Board.IsNote(tb);
                                w.WriteStartObject();
                                w.WriteString("type", "text"); w.WriteBoolean("note", note);
                                w.WriteNumber("x", R1(r.X)); w.WriteNumber("y", R1(r.Y));
                                if (note) { w.WriteNumber("w", R1(r.Width)); w.WriteNumber("h", R1(r.Height)); }
                                w.WriteString("text", tb.Text); w.WriteNumber("size", R1(tb.FontSize));
                                w.WriteString("color", Hex((tb.Foreground as SolidColorBrush)?.Color ?? Colors.Black));
                                w.WriteEndObject();
                                break;
                            case Image img:
                                var bytes = img.Tag as byte[] ?? (img.Source is BitmapSource bs ? AppController.EncodePng(bs) : null);
                                if (bytes == null) break;
                                w.WriteStartObject();
                                w.WriteString("type", "image");
                                w.WriteNumber("x", R1(r.X)); w.WriteNumber("y", R1(r.Y)); w.WriteNumber("w", R1(r.Width)); w.WriteNumber("h", R1(r.Height));
                                w.WriteString("src", $"data:{Mime(bytes)};base64,{Convert.ToBase64String(bytes)}");
                                w.WriteEndObject();
                                break;
                        }
                    }
                    w.WriteEndArray();
                    w.WriteEndObject();
                }
                w.WriteEndArray();
                w.WriteEndObject();
            }
            File.Move(tmp, path, true);
        }

        private static string Mime(byte[] b) =>
            b.Length > 3 && b[0] == 0xFF && b[1] == 0xD8 ? "image/jpeg" :
            b.Length > 3 && b[0] == (byte)'G' && b[1] == (byte)'I' ? "image/gif" :
            b.Length > 2 && b[0] == (byte)'B' && b[1] == (byte)'M' ? "image/bmp" : "image/png";

        public static void Load(Board board, string path)
        {
            using (var fs = File.OpenRead(path))
            {
                int b0 = fs.ReadByte(), b1 = fs.ReadByte();
                if (b0 == 'P' && b1 == 'K') { fs.Close(); LoadLegacyZip(board, path); return; } // köhnə v9.0 ZIP formatı
            }
            var root = JsonNode.Parse(File.ReadAllText(path)) as JsonObject;
            if (root == null || (string)root["app"] != "PenSync" || root["pages"] is not JsonArray jpages)
                throw new InvalidDataException("Bu fayl PenSync layihəsi deyil.");

            var pages = new List<(BgMode, StrokeCollection, List<UIElement>)>();
            foreach (var jp in jpages.OfType<JsonObject>())
            {
                string bgName = (string)jp["bg"] ?? "white";
                int bgi = Array.IndexOf(BgNames, bgName);
                var bg = bgi >= 0 ? (BgMode)bgi : BgMode.White;
                var strokes = new StrokeCollection();
                var els = new List<UIElement>();
                foreach (var it in (jp["items"] as JsonArray ?? new JsonArray()).OfType<JsonObject>())
                {
                    try
                    {
                        switch ((string)it["type"])
                        {
                            case "stroke": strokes.Add(ToStroke(it)); break;
                            case "shape": els.Add(ToShape(it)); break;
                            case "text": els.Add(ToText(board, it)); break;
                            case "image": var im = ToImage(it); if (im != null) els.Add(im); break;
                        }
                    }
                    catch (Exception ex) { Log.Error("Load item", ex); }
                }
                pages.Add((bg, strokes, els));
            }
            board.ReplaceAll(pages);
        }

        private static double D(JsonNode n, double def = 0) => n == null ? def : n.GetValue<double>();

        private static Stroke ToStroke(JsonObject it)
        {
            var arr = it["pts"] as JsonArray;
            var pts = new StylusPointCollection();
            for (int i = 0; i + 2 < arr.Count; i += 3)
                pts.Add(new StylusPoint(D(arr[i]), D(arr[i + 1]), (float)Math.Clamp(D(arr[i + 2], 0.5), 0.0, 1.0)));
            if (pts.Count == 1) pts.Add(new StylusPoint(pts[0].X + 0.5, pts[0].Y + 0.5, pts[0].PressureFactor));
            double size = Math.Max(1, D(it["size"], 4));
            bool marker = (string)it["tool"] == "marker";
            string brush = (string)it["brush"] ?? "pen";
            var baseColor = ParseColor((string)it["color"], Colors.Red);
            byte alpha = (byte)Math.Round(255 * Math.Clamp(D(it["opacity"], 1), 0.05, 1));
            if (!marker)
            {
                var bda = new DrawingAttributes { Color = Color.FromArgb(alpha, baseColor.R, baseColor.G, baseColor.B) };
                BrushKinds.Configure(bda, brush, size);
                return brush == "pen" || brush == "calli" ? new Stroke(pts, bda) : new BrushStroke(pts, bda);
            }
            var da = new DrawingAttributes
            {
                Color = baseColor,
                FitToCurve = true,
                Width = marker ? size * 2.2 : size,
                Height = marker ? size * 5 : size,
                IsHighlighter = marker,
                IgnorePressure = marker,
                StylusTip = marker ? StylusTip.Rectangle : StylusTip.Ellipse
            };
            return new Stroke(pts, da);
        }

        private static UIElement ToShape(JsonObject it)
        {
            var sh = new ShapeElement();
            sh.SetState(new ShapeState
            {
                Kind = (string)it["kind"] ?? "Düzbucaqlı",
                Width = Math.Max(2, D(it["w"], 100)), Height = Math.Max(2, D(it["h"], 100)),
                Depth = D(it["depth"], 70), Rotate = D(it["rot"]), Skew = D(it["skew"]), Yaw = D(it["yaw"]), Pitch = D(it["pitch"]),
                Color = (string)it["color"] ?? "#FF3B30", Thickness = Math.Max(1, D(it["size"], 4)),
                FlipX = it["flipX"]?.GetValue<bool>() ?? false, FlipY = it["flipY"]?.GetValue<bool>() ?? false,
                Filled = it["fill"]?.GetValue<bool>() ?? false,
                Poly = (it["poly"] as JsonArray)?.Select(n => D(n)).ToArray(),
                Expr = (string)it["expr"], Time = (string)it["time"], XRange = D(it["xr"], 10)
            });
            InkCanvas.SetLeft(sh, D(it["x"])); InkCanvas.SetTop(sh, D(it["y"]));
            return sh;
        }

        private static UIElement ToText(Board board, JsonObject it)
        {
            bool note = it["note"]?.GetValue<bool>() ?? false;
            var e = new ElementDto
            {
                Text = (string)it["text"] ?? "", FontSize = D(it["size"], note ? 16 : 24),
                Color = (string)it["color"], W = D(it["w"], 220), H = D(it["h"], 130)
            };
            var tb = note ? MakeNote(board, e) : MakeText(board, e);
            InkCanvas.SetLeft(tb, D(it["x"])); InkCanvas.SetTop(tb, D(it["y"]));
            return tb;
        }

        private static UIElement ToImage(JsonObject it)
        {
            string src = (string)it["src"];
            int comma = src?.IndexOf(',') ?? -1;
            if (comma < 0) return null;
            byte[] bytes = Convert.FromBase64String(src.Substring(comma + 1));
            var bmp = new BitmapImage();
            bmp.BeginInit();
            bmp.CacheOption = BitmapCacheOption.OnLoad;
            bmp.StreamSource = new MemoryStream(bytes);
            bmp.EndInit();
            bmp.Freeze();
            var img = new Image { Source = bmp, Stretch = Stretch.Fill, Width = D(it["w"], bmp.Width), Height = D(it["h"], bmp.Height), Tag = bytes };
            RenderOptions.SetBitmapScalingMode(img, BitmapScalingMode.HighQuality);
            InkCanvas.SetLeft(img, D(it["x"])); InkCanvas.SetTop(img, D(it["y"]));
            return img;
        }
    }
}
