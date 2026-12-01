using System;
using System.Runtime.InteropServices;
using System.Threading;

internal static class FullscreenProbe
{
    [StructLayout(LayoutKind.Sequential)]
    private struct Rect { public int Left, Top, Right, Bottom; }

    [StructLayout(LayoutKind.Sequential)]
    private struct MonitorInfo { public int Size; public Rect Bounds, Work; public int Flags; }

    [DllImport("user32.dll")] private static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] private static extern IntPtr GetShellWindow();
    [DllImport("user32.dll")] private static extern uint GetWindowThreadProcessId(IntPtr window, out int process);
    [DllImport("user32.dll")] private static extern IntPtr MonitorFromWindow(IntPtr window, int flags);
    [DllImport("user32.dll", CharSet = CharSet.Auto)] private static extern bool GetMonitorInfo(IntPtr monitor, ref MonitorInfo info);
    [DllImport("user32.dll")] private static extern bool GetWindowRect(IntPtr window, out Rect bounds);
    [DllImport("user32.dll")] private static extern bool IsIconic(IntPtr window);
    [DllImport("user32.dll")] private static extern bool IsZoomed(IntPtr window);
    [DllImport("user32.dll")] private static extern bool SetProcessDPIAware();
    [DllImport("user32.dll")] private static extern bool SetProcessDpiAwarenessContext(IntPtr context);
    [DllImport("dwmapi.dll")] private static extern int DwmGetWindowAttribute(IntPtr window, int attribute, out Rect value, int size);
    [DllImport("shcore.dll")] private static extern int SetProcessDpiAwareness(int value);

    private static bool SameBounds(Rect a, Rect b)
    {
        return Math.Abs(a.Left - b.Left) <= 2 && Math.Abs(a.Right - b.Right) <= 2 &&
            Math.Abs(a.Top - b.Top) <= 2 && Math.Abs(a.Bottom - b.Bottom) <= 2;
    }

    private static bool IsFullscreen(int overlayProcess)
    {
        var window = GetForegroundWindow();
        if (window == IntPtr.Zero || window == GetShellWindow() || IsIconic(window)) return false;
        int process;
        GetWindowThreadProcessId(window, out process);
        if (process == overlayProcess) return false;
        var monitor = new MonitorInfo { Size = Marshal.SizeOf(typeof(MonitorInfo)) };
        // MonitorFromWindow with no fallback avoids treating off-desktop windows as fullscreen.
        if (!GetMonitorInfo(MonitorFromWindow(window, 0), ref monitor) || (monitor.Flags & 1) == 0) return false;
        Rect actual;
        if (DwmGetWindowAttribute(window, 9, out actual, Marshal.SizeOf(typeof(Rect))) != 0 &&
            !GetWindowRect(window, out actual)) return false;
        // A maximized window may occupy all bounds when the taskbar is set to auto-hide.
        return SameBounds(actual, monitor.Bounds) && !(IsZoomed(window) && SameBounds(actual, monitor.Work));
    }

    private static void Main(string[] args)
    {
        int overlayProcess;
        if (args.Length != 1 || !int.TryParse(args[0], out overlayProcess)) return;
        // Exit when Electron closes the pipe, including abrupt parent termination.
        new Thread(() => { Console.In.Read(); Environment.Exit(0); }) { IsBackground = true }.Start();
        try {
            if (!SetProcessDpiAwarenessContext(new IntPtr(-4))) SetProcessDpiAwareness(2);
        } catch (EntryPointNotFoundException) { SetProcessDPIAware(); }
        bool lastSample = false, reported = false;
        while (true) {
            bool fullscreen = IsFullscreen(overlayProcess);
            if (fullscreen == lastSample && fullscreen != reported) {
                Console.WriteLine(fullscreen ? "1" : "0");
                Console.Out.Flush();
                reported = fullscreen;
            }
            lastSample = fullscreen;
            Thread.Sleep(400);
        }
    }
}
