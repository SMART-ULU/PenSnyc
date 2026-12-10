using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Windows;
using System.Windows.Interop;
using System.Windows.Media;
using System.Windows.Media.Imaging;

namespace PenSync
{
    /// <summary>Windows API çağırışları (pəncərə üslubları, monitorlar, ekran görüntüsü).</summary>
    public static class Native
    {
        public const int GWL_EXSTYLE = -20;
        public const int WS_EX_TRANSPARENT = 0x20;
        public const int WS_EX_TOOLWINDOW = 0x80;
        public const int WS_EX_LAYERED = 0x80000;
        public const int WS_EX_NOACTIVATE = 0x08000000;

        public static readonly IntPtr HWND_TOPMOST = new IntPtr(-1);
        public const uint SWP_NOSIZE = 0x1, SWP_NOMOVE = 0x2, SWP_NOZORDER = 0x4, SWP_NOACTIVATE = 0x10, SWP_SHOWWINDOW = 0x40;

        public const uint WDA_NONE = 0x0;
        public const uint WDA_EXCLUDEFROMCAPTURE = 0x11;

        public const int WM_HOTKEY = 0x0312;
        public const uint MOD_ALT = 0x1, MOD_CONTROL = 0x2, MOD_SHIFT = 0x4, MOD_NOREPEAT = 0x4000;

        [StructLayout(LayoutKind.Sequential)]
        public struct RECT
        {
            public int Left, Top, Right, Bottom;
            public int Width => Right - Left;
            public int Height => Bottom - Top;
            public RECT(int l, int t, int r, int b) { Left = l; Top = t; Right = r; Bottom = b; }
            public bool Contains(int x, int y) => x >= Left && x < Right && y >= Top && y < Bottom;
        }

        [StructLayout(LayoutKind.Sequential)]
        public struct POINT { public int X, Y; }

        [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
        public struct MONITORINFO
        {
            public int cbSize;
            public RECT rcMonitor;
            public RECT rcWork;
            public uint dwFlags;
        }

        [DllImport("user32.dll", EntryPoint = "GetWindowLongPtrW")]
        private static extern IntPtr GetWindowLongPtr64(IntPtr hWnd, int nIndex);
        [DllImport("user32.dll", EntryPoint = "SetWindowLongPtrW")]
        private static extern IntPtr SetWindowLongPtr64(IntPtr hWnd, int nIndex, IntPtr value);

        public static int GetExStyle(IntPtr hwnd) => (int)GetWindowLongPtr64(hwnd, GWL_EXSTYLE).ToInt64();
        public static void SetExStyle(IntPtr hwnd, int style) => SetWindowLongPtr64(hwnd, GWL_EXSTYLE, new IntPtr(style));

        [DllImport("user32.dll", SetLastError = true)]
        public static extern bool SetWindowPos(IntPtr hWnd, IntPtr after, int x, int y, int cx, int cy, uint flags);

        [DllImport("user32.dll")]
        public static extern bool SetWindowDisplayAffinity(IntPtr hWnd, uint affinity);

        [DllImport("user32.dll")]
        public static extern bool GetCursorPos(out POINT pt);

        [DllImport("user32.dll")]
        public static extern bool GetWindowRect(IntPtr hWnd, out RECT rect);

        public static RECT WindowRect(Window w)
        {
            GetWindowRect(Hwnd(w), out var r);
            return r;
        }

        public static void MoveWindowPx(Window w, int x, int y)
        {
            var h = Hwnd(w);
            if (h != IntPtr.Zero) SetWindowPos(h, IntPtr.Zero, x, y, 0, 0, SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE);
        }

        public static bool IsOnAnyMonitor(int x, int y)
        {
            foreach (var m in GetMonitors()) if (m.Bounds.Contains(x, y)) return true;
            return false;
        }

        [DllImport("user32.dll")]
        public static extern bool RegisterHotKey(IntPtr hWnd, int id, uint mods, uint vk);
        [DllImport("user32.dll")]
        public static extern bool UnregisterHotKey(IntPtr hWnd, int id);

        private delegate bool MonitorEnumProc(IntPtr hMonitor, IntPtr hdc, ref RECT rc, IntPtr data);
        [DllImport("user32.dll")]
        private static extern bool EnumDisplayMonitors(IntPtr hdc, IntPtr clip, MonitorEnumProc proc, IntPtr data);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)]
        private static extern bool GetMonitorInfo(IntPtr hMonitor, ref MONITORINFO info);
        [DllImport("user32.dll")]
        private static extern IntPtr MonitorFromPoint(POINT pt, uint flags);
        [DllImport("shcore.dll")]
        private static extern int GetDpiForMonitor(IntPtr hmonitor, int dpiType, out uint dpiX, out uint dpiY);

        public sealed class Monitor
        {
            public IntPtr Handle;
            public RECT Bounds;   // piksel
            public RECT Work;     // piksel (taskbar xaric)
            public double Scale;  // 1.0 = 100%, 1.25 = 125% ...
            public bool Primary;
        }

        public static List<Monitor> GetMonitors()
        {
            var list = new List<Monitor>();
            EnumDisplayMonitors(IntPtr.Zero, IntPtr.Zero, (IntPtr h, IntPtr dc, ref RECT r, IntPtr d) =>
            {
                list.Add(Describe(h));
                return true;
            }, IntPtr.Zero);
            return list;
        }

        private static Monitor Describe(IntPtr h)
        {
            var mi = new MONITORINFO { cbSize = Marshal.SizeOf<MONITORINFO>() };
            GetMonitorInfo(h, ref mi);
            double scale = 1.0;
            try
            {
                if (GetDpiForMonitor(h, 0, out uint dx, out _) == 0 && dx > 0) scale = dx / 96.0;
            }
            catch { }
            return new Monitor { Handle = h, Bounds = mi.rcMonitor, Work = mi.rcWork, Scale = scale, Primary = (mi.dwFlags & 1) != 0 };
        }

        /// <summary>Verilmiş ekran nöqtəsinin (piksel) olduğu monitor.</summary>
        public static Monitor MonitorAt(int x, int y)
        {
            var h = MonitorFromPoint(new POINT { X = x, Y = y }, 2 /* MONITOR_DEFAULTTONEAREST */);
            return Describe(h);
        }

        public static Monitor MonitorAtCursor()
        {
            GetCursorPos(out var p);
            return MonitorAt(p.X, p.Y);
        }

        public static IntPtr Hwnd(Window w) => new WindowInteropHelper(w).Handle;

        [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();

        /// <summary>Pəncərəni piksel koordinatları ilə yerləşdirir.</summary>
        public static void PlacePixels(Window w, RECT r)
        {
            var h = Hwnd(w);
            if (h == IntPtr.Zero) return;
            SetWindowPos(h, IntPtr.Zero, r.Left, r.Top, r.Width, r.Height, SWP_NOZORDER | SWP_NOACTIVATE);
        }

        public static readonly IntPtr HWND_NOTOPMOST = new IntPtr(-2);

        public static void BringTopmost(Window w)
        {
            var h = Hwnd(w);
            if (h != IntPtr.Zero) SetWindowPos(h, HWND_TOPMOST, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE);
        }

        /// <summary>Pəncərəni "həmişə üstdə" rejimindən çıxarır (başqa proqram üstə gələ bilsin).</summary>
        public static void SetNotTopmost(Window w)
        {
            var h = Hwnd(w);
            if (h != IntPtr.Zero) SetWindowPos(h, HWND_NOTOPMOST, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE);
        }

        public static void SetClickThrough(Window w, bool on)
        {
            var h = Hwnd(w);
            if (h == IntPtr.Zero) return;
            int ex = GetExStyle(h);
            int nex = on ? (ex | WS_EX_TRANSPARENT | WS_EX_LAYERED) : (ex & ~WS_EX_TRANSPARENT);
            if (nex != ex) SetExStyle(h, nex);
        }

        public static void MakeToolWindow(Window w, bool noActivate)
        {
            var h = Hwnd(w);
            if (h == IntPtr.Zero) return;
            int ex = GetExStyle(h) | WS_EX_TOOLWINDOW;
            if (noActivate) ex |= WS_EX_NOACTIVATE;
            SetExStyle(h, ex);
        }

        public static void ExcludeFromCapture(Window w, bool exclude)
        {
            try
            {
                var h = Hwnd(w);
                if (h != IntPtr.Zero) SetWindowDisplayAffinity(h, exclude ? WDA_EXCLUDEFROMCAPTURE : WDA_NONE);
            }
            catch { }
        }

        // ------------------------------------------------------------------
        // GDI ekran görüntüsü
        // ------------------------------------------------------------------
        [DllImport("user32.dll")] public static extern IntPtr GetDC(IntPtr hwnd);
        [DllImport("user32.dll")] public static extern int ReleaseDC(IntPtr hwnd, IntPtr hdc);
        [DllImport("gdi32.dll")] public static extern IntPtr CreateCompatibleDC(IntPtr hdc);
        [DllImport("gdi32.dll")] public static extern bool DeleteDC(IntPtr hdc);
        [DllImport("gdi32.dll")] public static extern IntPtr SelectObject(IntPtr hdc, IntPtr obj);
        [DllImport("gdi32.dll")] public static extern bool DeleteObject(IntPtr obj);
        [DllImport("gdi32.dll")] public static extern bool BitBlt(IntPtr dst, int x, int y, int w, int h, IntPtr src, int sx, int sy, uint rop);
        [DllImport("gdi32.dll")] public static extern bool StretchBlt(IntPtr dst, int x, int y, int w, int h, IntPtr src, int sx, int sy, int sw, int sh, uint rop);
        [DllImport("gdi32.dll")] public static extern int SetStretchBltMode(IntPtr hdc, int mode);
        [DllImport("gdi32.dll")] public static extern IntPtr CreatePen(int style, int width, uint color);
        [DllImport("gdi32.dll")] public static extern IntPtr CreateSolidBrush(uint color);
        [DllImport("gdi32.dll")] public static extern IntPtr GetStockObject(int obj);
        [DllImport("gdi32.dll")] public static extern bool Ellipse(IntPtr hdc, int l, int t, int r, int b);

        [StructLayout(LayoutKind.Sequential)]
        public struct BITMAPINFOHEADER
        {
            public int biSize, biWidth, biHeight;
            public short biPlanes, biBitCount;
            public int biCompression, biSizeImage, biXPelsPerMeter, biYPelsPerMeter, biClrUsed, biClrImportant;
        }

        [DllImport("gdi32.dll")]
        public static extern IntPtr CreateDIBSection(IntPtr hdc, ref BITMAPINFOHEADER bmi, uint usage, out IntPtr bits, IntPtr section, uint offset);

        public const uint SRCCOPY = 0x00CC0020;
        public const uint CAPTUREBLT = 0x40000000;
        public const int HALFTONE = 4;
        public const int NULL_BRUSH = 5;

        /// <summary>Ekranın bir hissəsini (piksel) şəkil kimi götürür.</summary>
        public static BitmapSource CaptureScreen(RECT r)
        {
            int w = Math.Max(1, r.Width), h = Math.Max(1, r.Height);
            using var cap = new ScreenGrabber(w, h);
            cap.Grab(r, w, h, false);
            var bmp = BitmapSource.Create(w, h, 96, 96, PixelFormats.Bgr32, null, cap.Bits, w * 4);
            bmp.Freeze();
            return bmp;
        }
    }

    /// <summary>Təkrar istifadə olunan GDI ekran tutucusu (video qeyd üçün sürətli).</summary>
    public sealed class ScreenGrabber : IDisposable
    {
        private readonly IntPtr _memDc, _dib, _old;
        private readonly IntPtr _bitsPtr;
        public readonly int Width, Height;
        public readonly byte[] Bits;

        public ScreenGrabber(int width, int height)
        {
            Width = width; Height = height;
            Bits = new byte[width * height * 4];
            IntPtr screen = Native.GetDC(IntPtr.Zero);
            _memDc = Native.CreateCompatibleDC(screen);
            var bih = new Native.BITMAPINFOHEADER
            {
                biSize = Marshal.SizeOf<Native.BITMAPINFOHEADER>(),
                biWidth = width,
                biHeight = -height, // yuxarıdan aşağı
                biPlanes = 1,
                biBitCount = 32,
                biCompression = 0
            };
            _dib = Native.CreateDIBSection(screen, ref bih, 0, out _bitsPtr, IntPtr.Zero, 0);
            _old = Native.SelectObject(_memDc, _dib);
            Native.ReleaseDC(IntPtr.Zero, screen);
        }

        /// <summary>Ekrandan src sahəsini götürüb (lazım olsa kiçildib) Bits massivinə yazır.</summary>
        public void Grab(Native.RECT src, int outW, int outH, bool drawCursor)
        {
            IntPtr screen = Native.GetDC(IntPtr.Zero);
            try
            {
                if (outW == src.Width && outH == src.Height)
                {
                    Native.BitBlt(_memDc, 0, 0, outW, outH, screen, src.Left, src.Top, Native.SRCCOPY | Native.CAPTUREBLT);
                }
                else
                {
                    Native.SetStretchBltMode(_memDc, Native.HALFTONE);
                    Native.StretchBlt(_memDc, 0, 0, outW, outH, screen, src.Left, src.Top, src.Width, src.Height, Native.SRCCOPY | Native.CAPTUREBLT);
                }
            }
            finally { Native.ReleaseDC(IntPtr.Zero, screen); }

            if (drawCursor && Native.GetCursorPos(out var p) && src.Contains(p.X, p.Y))
            {
                double sx = (double)outW / src.Width, sy = (double)outH / src.Height;
                int cx = (int)((p.X - src.Left) * sx), cy = (int)((p.Y - src.Top) * sy);
                // Qırmızı halqa + sarı nöqtə: izah zamanı hara göstərildiyi videoda görünsün
                IntPtr pen = Native.CreatePen(0, 3, 0x003B3BFF);
                IntPtr oldPen = Native.SelectObject(_memDc, pen);
                IntPtr oldBrush = Native.SelectObject(_memDc, Native.GetStockObject(Native.NULL_BRUSH));
                Native.Ellipse(_memDc, cx - 12, cy - 12, cx + 12, cy + 12);
                Native.SelectObject(_memDc, oldBrush);
                IntPtr dot = Native.CreateSolidBrush(0x0000FFFF);
                oldBrush = Native.SelectObject(_memDc, dot);
                Native.Ellipse(_memDc, cx - 3, cy - 3, cx + 4, cy + 4);
                Native.SelectObject(_memDc, oldBrush);
                Native.SelectObject(_memDc, oldPen);
                Native.DeleteObject(pen);
                Native.DeleteObject(dot);
            }

            Marshal.Copy(_bitsPtr, Bits, 0, Bits.Length);
        }

        public void Dispose()
        {
            Native.SelectObject(_memDc, _old);
            Native.DeleteObject(_dib);
            Native.DeleteDC(_memDc);
        }
    }
}
