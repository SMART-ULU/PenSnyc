using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Text.Json;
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

        public static void Save(Board board, string path)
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

        public static void Load(Board board, string path)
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
    }
}
