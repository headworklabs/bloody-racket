# Uses the open window the way a person would, on a real Windows desktop: rolls, mutates, then drags the hit
# into another program. Run while donk_check holds the window open at the top left of the screen.
param([string] $Out = "check")
Add-Type -AssemblyName System.Drawing, System.Windows.Forms
Add-Type @'
using System; using System.Text; using System.Runtime.InteropServices;
public static class Hands {
  [StructLayout(LayoutKind.Sequential)] public struct R { public int l, t, r, b; }
  [StructLayout(LayoutKind.Sequential)] public struct Info { public int size, flags; public IntPtr active, focus, capture, menu, move, caret; public R rc; }
  [StructLayout(LayoutKind.Sequential)] public struct P { public int x, y; }
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] public static extern void mouse_event(uint f, int x, int y, uint d, UIntPtr e);
  [DllImport("user32.dll")] public static extern bool GetGUIThreadInfo(uint t, ref Info i);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] public static extern IntPtr WindowFromPoint(P p);
  public static string Class(IntPtr h) { var s = new StringBuilder(200); GetClassName(h, s, 200); return s.ToString(); }
  public static string Focus() { var i = new Info(); i.size = Marshal.SizeOf(i); GetGUIThreadInfo(0, ref i); return i.focus == IntPtr.Zero ? "nothing" : Class(i.focus); }
  public static string At(int x, int y) { return Class(WindowFromPoint(new P { x = x, y = y })); }
}
'@
$Out = (New-Item -ItemType Directory -Force $Out).FullName
function Move-To($x, $y) { [Hands]::SetCursorPos($x, $y) | Out-Null; Start-Sleep -Milliseconds 30 }
function Press { [Hands]::mouse_event(2, 0, 0, 0, [UIntPtr]::Zero); Start-Sleep -Milliseconds 60 }
function Release { [Hands]::mouse_event(4, 0, 0, 0, [UIntPtr]::Zero); Start-Sleep -Milliseconds 60 }
function Click($x, $y) { Move-To $x $y; Press; Release; Start-Sleep -Milliseconds 700 }
function Photo($name) {
  $r = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds; $b = New-Object System.Drawing.Bitmap $r.Width, $r.Height
  [System.Drawing.Graphics]::FromImage($b).CopyFromScreen(0, 0, 0, 0, $b.Size); $b.Save("$Out\$name.png")
}
# Another program, waiting for a file.
$dropped = "$Out\dropped.txt"
$form = @"
Add-Type -AssemblyName System.Windows.Forms
`$f = New-Object System.Windows.Forms.Form -Property @{ Text = 'Drop here'; StartPosition = 'Manual'; Left = 690; Top = 60; Width = 300; Height = 300; TopMost = `$true; AllowDrop = `$true }
`$f.Add_DragEnter({ `$_.Effect = 'Copy' }); `$f.Add_DragDrop({ `$_.Data.GetData('FileDrop') | Set-Content '$dropped' })
`$t = New-Object System.Windows.Forms.Timer -Property @{ Interval = 45000; Enabled = `$true }; `$t.Add_Tick({ `$f.Close() })
[System.Windows.Forms.Application]::Run(`$f)
"@
$target = Start-Process powershell -PassThru -WindowStyle Hidden -ArgumentList '-STA', '-NoProfile', '-EncodedCommand', ([Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes($form)))
Start-Sleep 6
"under the mouse: $([Hands]::At(330, 400))"
Click 92 366; Click 92 452
$focus = [Hands]::Focus(); "keyboard after clicking: $focus"
Click 330 400; Photo 'rolled'
Move-To 568 366; Press
for ($i = 1; $i -le 40; $i++) { Move-To (568 + 6.8 * $i) (366 - 3.5 * $i) }
Photo 'dragging'; Start-Sleep -Milliseconds 500; Release; Start-Sleep 3; Photo 'dropped'
if (-not $target.HasExited) { $target.Kill() }
$bad = $false
if (Test-Path $dropped) {
  $f = Get-Content $dropped | Select-Object -First 1; $n = (Get-Item $f).Length
  "ok    dragged out $f, $n bytes"; if ($n -lt 2000) { $bad = $true }
} else { "FAIL  nothing arrived in the other program"; $bad = $true }
if ($focus -match 'Chrome|Edge|WebView') { "FAIL  the page kept the keyboard"; $bad = $true } else { "ok    the keyboard went back to the host" }
if ($bad) { exit 1 }
