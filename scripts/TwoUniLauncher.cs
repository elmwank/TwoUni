using System;
using System.Diagnostics;
using System.IO;
using System.Windows.Forms;

namespace TwoUniLauncher
{
    internal static class Program
    {
        [STAThread]
        private static void Main()
        {
            string baseDir = AppDomain.CurrentDomain.BaseDirectory;
            string indexPath = Path.Combine(baseDir, "index.html");

            if (!File.Exists(indexPath))
            {
                MessageBox.Show(
                    "Không tìm thấy file index.html trong cùng thư mục với TwoUni.exe.\nVui lòng đặt TwoUni.exe ngay trong thư mục oneunifake.",
                    "TwoUni",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error
                );
                return;
            }

            string fileUrl = new Uri(indexPath).AbsoluteUri;
            string browserPath = FindBrowser();

            if (browserPath == null)
            {
                // Nếu không có Edge/Chrome thì mở bằng trình duyệt mặc định
                Process.Start(new ProcessStartInfo(fileUrl) { UseShellExecute = true });
                return;
            }

            string profileDir = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "TwoUniDesktopProfile"
            );

            string args = string.Format(
                "--app=\"{0}\" --window-size=430,880 --user-data-dir=\"{1}\" --no-first-run --disable-features=TranslateUI",
                fileUrl,
                profileDir
            );

            Process.Start(new ProcessStartInfo
            {
                FileName = browserPath,
                Arguments = args,
                UseShellExecute = false
            });
        }

        private static string FindBrowser()
        {
            string[] candidates =
            {
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), @"Microsoft\Edge\Application\msedge.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), @"Microsoft\Edge\Application\msedge.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), @"Google\Chrome\Application\chrome.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), @"Google\Chrome\Application\chrome.exe")
            };

            foreach (string path in candidates)
            {
                if (File.Exists(path)) return path;
            }

            return null;
        }
    }
}
