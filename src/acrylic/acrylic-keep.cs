using System;
using System.Globalization;
using System.Runtime.InteropServices;

internal static class Program
{
    private const uint WM_NCACTIVATE = 0x0086;

    [DllImport("user32.dll", SetLastError = true)]
    private static extern bool PostMessage(IntPtr hWnd, uint msg, IntPtr wParam, IntPtr lParam);

    [DllImport("user32.dll")]
    private static extern bool IsWindow(IntPtr hWnd);

    [DllImport("user32.dll")]
    private static extern bool IsWindowVisible(IntPtr hWnd);

    [DllImport("user32.dll")]
    private static extern bool IsIconic(IntPtr hWnd);

    private static void Main()
    {
        string line;
        while ((line = Console.ReadLine()) != null)
        {
            line = line.Trim();
            if (line.Length == 0) continue;
            long raw;
            bool ok = line.StartsWith("0x", StringComparison.OrdinalIgnoreCase)
                ? long.TryParse(line.Substring(2), NumberStyles.HexNumber, CultureInfo.InvariantCulture, out raw)
                : long.TryParse(line, NumberStyles.Integer, CultureInfo.InvariantCulture, out raw);
            if (!ok || raw == 0) continue;
            IntPtr hwnd = new IntPtr(raw);
            if (IsWindow(hwnd) && IsWindowVisible(hwnd) && !IsIconic(hwnd))
            {
                PostMessage(hwnd, WM_NCACTIVATE, (IntPtr)1, (IntPtr)(-1));
            }
        }
    }
}
