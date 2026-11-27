using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Text;
using System.Windows.Media;
using System.Windows.Media.Imaging;

namespace PenSync
{
    /// <summary>Şəkil və PDF ixracı (əlavə kitabxana olmadan).</summary>
    public static class Export
    {
        public static byte[] EncodeJpeg(BitmapSource b, int quality = 92)
        {
            // JPEG şəffaflığı dəstəkləmir — ağ fon üzərinə köçürürük
            var dv = new DrawingVisual();
            using (var dc = dv.RenderOpen())
            {
                dc.DrawRectangle(Brushes.White, null, new System.Windows.Rect(0, 0, b.Width, b.Height));
                dc.DrawImage(b, new System.Windows.Rect(0, 0, b.Width, b.Height));
            }
            var rtb = new RenderTargetBitmap(b.PixelWidth, b.PixelHeight, b.DpiX, b.DpiY, PixelFormats.Pbgra32);
            rtb.Render(dv);
            var enc = new JpegBitmapEncoder { QualityLevel = quality };
            enc.Frames.Add(BitmapFrame.Create(rtb));
            using var ms = new MemoryStream();
            enc.Save(ms);
            return ms.ToArray();
        }

        /// <summary>Hər səhifə bir JPEG şəkil olan PDF yazır. scale = piksel/DIP.</summary>
        public static void WritePdf(string path, IList<BitmapSource> pages, double scale)
        {
            var inv = CultureInfo.InvariantCulture;
            using var fs = new FileStream(path, FileMode.Create, FileAccess.Write);
            var offsets = new List<long>();
            void W(string s) { var b = Encoding.ASCII.GetBytes(s); fs.Write(b, 0, b.Length); }
            void Obj(int n) { while (offsets.Count < n) offsets.Add(0); offsets[n - 1] = fs.Position; W($"{n} 0 obj\n"); }

            W("%PDF-1.4\n");
            fs.Write(new byte[] { 0x25, 0xE2, 0xE3, 0xCF, 0xD3, 0x0A }, 0, 6);
            int n = pages.Count;
            var kids = new StringBuilder();
            for (int i = 0; i < n; i++) kids.Append(3 + i * 3).Append(" 0 R ");

            Obj(1); W("<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");
            Obj(2); W($"<< /Type /Pages /Kids [{kids}] /Count {n} >>\nendobj\n");

            for (int i = 0; i < n; i++)
            {
                var img = pages[i];
                byte[] jpg = EncodeJpeg(img, 90);
                int pw = img.PixelWidth, ph = img.PixelHeight;
                // Səhifə ölçüsü: ekrandakı ölçü (DIP) → pt
                double wPt = pw / scale * 0.75, hPt = ph / scale * 0.75;
                string ws = wPt.ToString("0.##", inv), hs = hPt.ToString("0.##", inv);
                int pageObj = 3 + i * 3, contentObj = pageObj + 1, imgObj = pageObj + 2;

                Obj(pageObj);
                W($"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {ws} {hs}] /Resources << /XObject << /Im0 {imgObj} 0 R >> >> /Contents {contentObj} 0 R >>\nendobj\n");
                string content = $"q {ws} 0 0 {hs} 0 0 cm /Im0 Do Q\n";
                Obj(contentObj);
                W($"<< /Length {content.Length} >>\nstream\n{content}endstream\nendobj\n");
                Obj(imgObj);
                W($"<< /Type /XObject /Subtype /Image /Width {pw} /Height {ph} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length {jpg.Length} >>\nstream\n");
                fs.Write(jpg, 0, jpg.Length);
                W("\nendstream\nendobj\n");
            }

            long xref = fs.Position;
            W($"xref\n0 {offsets.Count + 1}\n0000000000 65535 f \n");
            foreach (var o in offsets) W($"{o:D10} 00000 n \n");
            W($"trailer\n<< /Size {offsets.Count + 1} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n");
        }
    }
}
