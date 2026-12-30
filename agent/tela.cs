// Ajudante de tela do duckV: captura a tela e envia mouse e teclado (Windows).
// O hub/tela.mjs compila este arquivo com o csc do proprio Windows e conversa com ele por stdin/stdout.
//
// Entrada: uma ordem por linha, em ASCII. Saida: 1 byte de tipo + 4 bytes de tamanho + dados, na mesma ordem.
//   F mon lado tokens qualidade [hash]        foto do monitor  -> J (cabecalho + JPEG) ou S (nada mudou)
//   Z mon x0 y0 x1 y1 lado tokens qualidade   recorte ampliado -> J
//   L mon e|d|m x y vezes                     clique           M mon x y            mover
//   A mon x y x2 y2                           arrastar         W mon x y dy dx      rolar
//   T base64                                  digitar          K ctrl+s             teclas
//   J  janelas abertas -> D    N  monitores -> D    G hwnd  focar janela    X  bloquear o computador
//   P 0|1|3  manter acordado
// Uma ordem que comeca com @ veio de um agente e passa pelas travas de "Guarda" antes de valer.
// Nada do que e digitado e gravado ou devolvido.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Windows.Forms;

static class Tela
{
    [StructLayout(LayoutKind.Sequential)] struct MOUSEINPUT { public int dx, dy; public int data; public uint flags, time; public IntPtr extra; }
    [StructLayout(LayoutKind.Sequential)] struct KEYBDINPUT { public ushort vk, scan; public uint flags, time; public IntPtr extra; }
    [StructLayout(LayoutKind.Explicit)] struct U { [FieldOffset(0)] public MOUSEINPUT mi; [FieldOffset(0)] public KEYBDINPUT ki; }
    [StructLayout(LayoutKind.Sequential)] struct INPUT { public uint type; public U u; }
    [StructLayout(LayoutKind.Sequential)] struct CURSORINFO { public int size, flags; public IntPtr cursor; public Point pos; }
    [StructLayout(LayoutKind.Sequential)] struct RECT { public int l, t, r, b; }
    delegate bool EnumProc(IntPtr h, IntPtr p);

    [DllImport("user32.dll", SetLastError = true)] static extern uint SendInput(uint n, INPUT[] i, int size);
    [DllImport("user32.dll")] static extern bool SetCursorPos(int x, int y);
    [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
    [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr c);
    [DllImport("user32.dll")] static extern uint MapVirtualKey(uint code, uint type);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern short VkKeyScan(char c);
    [DllImport("user32.dll")] static extern bool GetCursorInfo(ref CURSORINFO ci);
    [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc f, IntPtr p);
    [DllImport("user32.dll")] static extern bool IsWindow(IntPtr h);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
    [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
    [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out RECT r);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
    [DllImport("user32.dll", EntryPoint = "GetWindowLong")] static extern int GetWindowLong(IntPtr h, int i);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
    [DllImport("user32.dll")] static extern void SwitchToThisWindow(IntPtr h, bool alt);
    [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int c);
    [DllImport("user32.dll")] static extern IntPtr WindowFromPoint(Point p);
    [DllImport("user32.dll")] static extern IntPtr GetAncestor(IntPtr h, uint f);
    [DllImport("user32.dll")] static extern bool LockWorkStation();
    [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int a, out int v, int n);
    [DllImport("kernel32.dll")] static extern uint SetThreadExecutionState(uint f);

    static readonly Dictionary<string, ushort> Teclas = new Dictionary<string, ushort> {
        {"enter",0x0D},{"tab",0x09},{"esc",0x1B},{"espaco",0x20},{"backspace",0x08},{"delete",0x2E},{"insert",0x2D},
        {"home",0x24},{"end",0x23},{"pageup",0x21},{"pagedown",0x22},{"cima",0x26},{"baixo",0x28},{"esquerda",0x25},{"direita",0x27},
        {"ctrl",0x11},{"shift",0x10},{"alt",0x12},{"win",0x5B},{"menu",0x5D},{"printscreen",0x2C}
    };
    static readonly HashSet<ushort> Estendidas = new HashSet<ushort> { 0x21, 0x22, 0x23, 0x24, 0x25, 0x26, 0x27, 0x28, 0x2C, 0x2D, 0x2E, 0x5B, 0x5D };
    static Stream saida;

    // ------------------------------------------------------------ Guarda: o que um agente nao pode tocar

    // Cofres de senha e dialogos de credencial: saem cobertos na foto que vai ao agente.
    static readonly HashSet<string> Secretas = new HashSet<string> {
        "1password", "bitwarden", "keepass", "keepassxc", "lastpass", "dashlane", "protonpass", "proton pass", "nordpass", "enpass", "keeperpasswordmanager",
        "roboform", "authy desktop", "credentialuibroker", "consent", "logonui"
    };
    // Onde o agente poderia se dar permissao sozinho ou desligar a protecao do computador.
    static readonly HashSet<string> Proibidas = new HashSet<string> {
        "duckv", "claude", "taskmgr", "regedit", "mmc", "sechealthui", "securityhealthsystray", "useraccountcontrolsettings"
    };
    // Terminais e editores com terminal: digitar ali rodaria comandos sem passar pela aprovacao do agente.
    static readonly HashSet<string> Comandos = new HashSet<string> {
        "cmd", "powershell", "powershell_ise", "pwsh", "windowsterminal", "openconsole", "conhost", "mintty", "wezterm-gui", "alacritty", "kitty", "hyper", "tabby",
        "warp", "putty", "bash", "wsl", "wslhost", "ubuntu", "code", "code - insiders", "cursor", "windsurf", "devenv", "rider64", "idea64", "studio64", "pycharm64",
        "webstorm64", "phpstorm64", "goland64", "clion64", "zed", "sublime_text", "wscript", "cscript"
    };
    // Explorador, menu Iniciar e Executar: a barra de endereco e a busca tambem rodam comandos.
    static readonly HashSet<string> Lancadores = new HashSet<string> { "explorer", "searchhost", "searchapp", "startmenuexperiencehost", "shellexperiencehost", "powertoys.powerlauncher" };
    static readonly HashSet<string> ComWin = new HashSet<string> { "win", "win+d", "win+tab", "win+cima", "win+baixo", "win+esquerda", "win+direita" };
    static Point ultima = new Point(int.MinValue, 0); // onde o agente deixou o mouse

    static string Processo(IntPtr h)
    {
        uint pid; GetWindowThreadProcessId(h, out pid);
        try { using (Process p = Process.GetProcessById((int)pid)) return p.ProcessName.ToLowerInvariant(); }
        catch (Exception) { return ""; }
    }
    static string Titulo(IntPtr h) { StringBuilder s = new StringBuilder(260); GetWindowText(h, s, 260); return s.ToString(); }

    static string Liberada(IntPtr h)
    {
        if (h == IntPtr.Zero) throw new Exception("nenhuma janela está em foco");
        h = GetAncestor(h, 2);
        string p = Processo(h);
        if (p == "") throw new Exception("essa janela é protegida pelo Windows");
        if (Secretas.Contains(p)) throw new Exception("essa janela guarda senhas; só a pessoa mexe nela");
        // O duckV tambem pode estar aberto num navegador: o titulo entrega.
        if (Proibidas.Contains(p) || Regex.IsMatch(Titulo(h), @"^(\(\d+\) )?duckV\b")) throw new Exception("essa janela controla as permissões ou a segurança; só a pessoa mexe nela");
        return p;
    }
    static void GuardaMouse(Point p, bool soEsquerdo)
    {
        string nome = Liberada(WindowFromPoint(p));
        if (!soEsquerdo && Comandos.Contains(nome)) throw new Exception("em terminais e editores de código só vale o clique esquerdo");
    }
    static void GuardaTeclado(string combo)
    {
        string nome = Liberada(GetForegroundWindow());
        if (Comandos.Contains(nome)) throw new Exception("digitar em terminais e editores de código é bloqueado; rode o comando pela sua própria ferramenta, que passa pela aprovação");
        bool lancador = Lancadores.Contains(nome);
        if (combo == null) { if (lancador) throw new Exception("digitar no Explorador, no menu Iniciar e no Executar é bloqueado; abra o programa pela sua ferramenta de comandos"); return; }
        List<string> t = new List<string>(combo.Split('+'));
        if (t.Contains("win") && !ComWin.Contains(combo)) throw new Exception("esse atalho do Windows é bloqueado");
        if (t.Contains("ctrl") && t.Contains("shift") && t.Contains("esc")) throw new Exception("esse atalho do Windows é bloqueado");
        if (lancador) foreach (string x in t) if (x == "insert" || (x.Length == 1 && !(t.Contains("ctrl") && "acxz".IndexOf(x) >= 0))) throw new Exception("essa tecla é bloqueada no Explorador e no menu Iniciar");
    }
    static Point Cursor() { CURSORINFO ci = new CURSORINFO(); ci.size = Marshal.SizeOf(ci); GetCursorInfo(ref ci); return ci.pos; }
    // Se o mouse saiu de onde o agente o deixou, a pessoa esta usando o computador: a acao nao vale.
    static void GuardaPessoa()
    {
        Point c = Cursor();
        if (ultima.X != int.MinValue && Math.Abs(c.X - ultima.X) + Math.Abs(c.Y - ultima.Y) > 6)
            throw new Exception("a pessoa mexeu no mouse; olhe a tela de novo antes de continuar");
    }

    // ------------------------------------------------------------ respostas

    static void Responder(char tipo, byte[] dados)
    {
        byte[] cab = { (byte)tipo, (byte)(dados.Length >> 24), (byte)(dados.Length >> 16), (byte)(dados.Length >> 8), (byte)dados.Length };
        saida.Write(cab, 0, 5); saida.Write(dados, 0, dados.Length); saida.Flush();
    }
    static void Texto(string t) { Responder('D', Encoding.UTF8.GetBytes(t)); }

    // ------------------------------------------------------------ teclado e mouse

    static void Enviar(INPUT i)
    {
        if (SendInput(1, new[] { i }, Marshal.SizeOf(typeof(INPUT))) == 0) throw new Exception("o Windows recusou o comando (tela bloqueada ou janela de administrador)");
    }

    static void Tecla(ushort vk, bool solta)
    {
        INPUT i = new INPUT(); i.type = 1;
        i.u.ki.vk = vk; i.u.ki.scan = (ushort)MapVirtualKey(vk, 0);
        i.u.ki.flags = (Estendidas.Contains(vk) ? 1u : 0u) | (solta ? 2u : 0u);
        Enviar(i); Thread.Sleep(8);
    }

    static void Combo(List<ushort> vks)
    {
        int feitas = 0;
        try { foreach (ushort v in vks) { Tecla(v, false); feitas++; } }
        finally { for (int k = feitas - 1; k >= 0; k--) Tecla(vks[k], true); }
    }

    static bool Direta(char c, bool letra)
    {
        short r = VkKeyScan(c);
        if (r == -1) return false;
        int mod = r >> 8; List<ushort> l = new List<ushort>();
        bool shift = (mod & 1) != 0;
        if (letra && Control.IsKeyLocked(Keys.CapsLock)) shift = !shift;
        if (shift) l.Add(0x10); if ((mod & 2) != 0) l.Add(0x11); if ((mod & 4) != 0) l.Add(0x12);
        l.Add((ushort)(r & 0xFF)); Combo(l);
        return true;
    }

    static void Unicode(char c)
    {
        for (int s = 0; s < 2; s++) { INPUT i = new INPUT(); i.type = 1; i.u.ki.scan = c; i.u.ki.flags = 4u | (s == 1 ? 2u : 0u); Enviar(i); }
        Thread.Sleep(8);
    }

    static void Digitar(string t, bool agente)
    {
        const string mortas = "^~`\u00B4\u00A8";
        IntPtr alvo = GetForegroundWindow();
        foreach (char c in t.Replace("\r\n", "\n"))
        {
            if (agente && GetForegroundWindow() != alvo) throw new Exception("a janela em foco mudou no meio da digitação; parte do texto não foi digitada");
            if (c == '\n') { Tecla(0x0D, false); Tecla(0x0D, true); continue; }
            if (c == '\t') { Tecla(0x09, false); Tecla(0x09, true); continue; }
            if (mortas.IndexOf(c) >= 0) { if (Direta(c, false)) Combo(new List<ushort> { 0x20 }); else Unicode(c); continue; }
            if (Direta(c, char.IsLetter(c))) continue;
            string d = c.ToString().Normalize(NormalizationForm.FormD);
            int m = d.Length == 2 ? "\u0302\u0303\u0300\u0301\u0308".IndexOf(d[1]) : -1;
            if (m >= 0 && VkKeyScan(mortas[m]) != -1 && VkKeyScan(d[0]) != -1) { Direta(mortas[m], false); Direta(d[0], true); }
            else Unicode(c);
        }
    }

    static void Mouse(uint flags, int data)
    {
        INPUT i = new INPUT(); i.type = 0; i.u.mi.flags = flags; i.u.mi.data = data; Enviar(i); Thread.Sleep(12);
    }

    static Rectangle Area(string mon)
    {
        Screen[] t = Screen.AllScreens; int m = int.Parse(mon);
        return m >= 0 && m < t.Length ? t[m].Bounds : Screen.PrimaryScreen.Bounds;
    }
    static Point Ponto(string mon, string x, string y)
    {
        Rectangle b = Area(mon);
        return new Point(b.X + Math.Max(0, Math.Min(b.Width - 1, int.Parse(x))), b.Y + Math.Max(0, Math.Min(b.Height - 1, int.Parse(y))));
    }
    static void Ir(Point p)
    {
        if (!SetCursorPos(p.X, p.Y)) throw new Exception("o Windows recusou o mouse (tela bloqueada)");
        Mouse(1, 0);
    }

    // ------------------------------------------------------------ janelas

    static bool Listavel(IntPtr h)
    {
        int oculta;
        if (!IsWindowVisible(h) || (DwmGetWindowAttribute(h, 14, out oculta, 4) == 0 && oculta != 0)) return false;
        return (GetWindowLong(h, -20) & 0x80) == 0; // sem as janelinhas de ferramenta
    }
    static string Limpo(string t) { return Regex.Replace(t, @"[\x00-\x1f]", " "); }
    static void Janelas(bool agente)
    {
        StringBuilder s = new StringBuilder(); IntPtr frente = GetForegroundWindow();
        EnumWindows(delegate(IntPtr h, IntPtr x)
        {
            string t = Titulo(h); RECT r;
            if (t == "" || !Listavel(h) || !GetWindowRect(h, out r)) return true;
            string p = Processo(h); if (p == "" || t == "Program Manager") return true;
            if (agente && Secretas.Contains(p)) return true;
            s.Append(h.ToInt64()).Append('\t').Append(Limpo(p)).Append('\t').Append(h == frente ? "frente" : IsIconic(h) ? "minimizada" : "").Append('\t').Append(Limpo(t)).Append('\n');
            return true;
        }, IntPtr.Zero);
        Texto(s.ToString());
    }
    static void Focar(IntPtr h, bool agente)
    {
        if (!IsWindow(h)) throw new Exception("essa janela não existe mais");
        if (agente) Liberada(h);
        if (IsIconic(h)) ShowWindow(h, 9);
        if (!SetForegroundWindow(h) || GetForegroundWindow() != h) SwitchToThisWindow(h, true);
    }

    // Cobre as janelas secretas na foto do agente, respeitando o que esta por cima delas.
    static void Cobrir(Graphics g, Rectangle b)
    {
        using (Region acima = new Region(Rectangle.Empty))
        using (Brush tinta = new SolidBrush(Color.FromArgb(40, 40, 38)))
            EnumWindows(delegate(IntPtr h, IntPtr x)
            {
                int oculta; RECT r;
                if (!IsWindowVisible(h) || IsIconic(h) || (DwmGetWindowAttribute(h, 14, out oculta, 4) == 0 && oculta != 0) || !GetWindowRect(h, out r)) return true;
                Rectangle q = Rectangle.FromLTRB(r.l - b.X, r.t - b.Y, r.r - b.X, r.b - b.Y);
                if (q.Width <= 0 || q.Height <= 0) return true;
                if (Secretas.Contains(Processo(h))) using (Region alvo = new Region(q)) { alvo.Exclude(acima); g.FillRegion(tinta, alvo); }
                // janela transparente ou que deixa o clique passar nao esconde o que esta embaixo
                else if ((GetWindowLong(h, -20) & 0x80020) == 0) acima.Union(q);
                return true;
            }, IntPtr.Zero);
    }

    // ------------------------------------------------------------ foto

    // Maior tamanho que cabe no lado maximo e no limite de tokens de imagem (blocos de 28 px) do modelo.
    static Size Caber(int w, int h, int lado, int tokens)
    {
        double e = Math.Min(1, (double)lado / Math.Max(w, h));
        while (Math.Ceiling(Math.Round(w * e) / 28) * Math.Ceiling(Math.Round(h * e) / 28) > tokens) e *= 0.995;
        return new Size(Math.Max(1, (int)Math.Round(w * e)), Math.Max(1, (int)Math.Round(h * e)));
    }

    static ulong Resumo(Bitmap bmp)
    {
        ulong h = 14695981039346656037UL;
        BitmapData bd = bmp.LockBits(new Rectangle(0, 0, bmp.Width, bmp.Height), ImageLockMode.ReadOnly, PixelFormat.Format32bppRgb);
        try
        {
            long[] linha = new long[bd.Stride / 8];
            for (int y = 0; y < bmp.Height; y++)
            {
                Marshal.Copy(new IntPtr(bd.Scan0.ToInt64() + (long)y * bd.Stride), linha, 0, linha.Length);
                for (int k = 0; k < linha.Length; k++) h = unchecked((h ^ (ulong)linha[k]) * 1099511628211UL);
            }
        }
        finally { bmp.UnlockBits(bd); }
        return h;
    }

    // recorte vazio = o monitor inteiro. No recorte, uma area pequena sai ampliada para o texto ficar legivel.
    static void Foto(Rectangle b, Rectangle recorte, int lado, int tokens, long qualidade, string anterior, bool agente)
    {
        bool inteira = recorte.IsEmpty;
        if (inteira) recorte = new Rectangle(0, 0, b.Width, b.Height);
        using (Bitmap bmp = new Bitmap(b.Width, b.Height, PixelFormat.Format32bppRgb))
        {
            using (Graphics g = Graphics.FromImage(bmp))
            {
                try { g.CopyFromScreen(b.Location, Point.Empty, b.Size); }
                catch (Exception) { throw new Exception("a tela do Windows está bloqueada"); }
                if (agente) Cobrir(g, b);
                CURSORINFO ci = new CURSORINFO(); ci.size = Marshal.SizeOf(ci);
                if (GetCursorInfo(ref ci) && ci.flags == 1)
                {
                    int x = ci.pos.X - b.X, y = ci.pos.Y - b.Y;
                    Point[] seta = { new Point(x, y), new Point(x, y + 17), new Point(x + 5, y + 13), new Point(x + 12, y + 12) };
                    g.SmoothingMode = SmoothingMode.AntiAlias; g.FillPolygon(Brushes.White, seta); g.DrawPolygon(Pens.Black, seta);
                }
            }
            string hash = Resumo(bmp).ToString("x16");
            if (hash == anterior) { Responder('S', new byte[0]); return; }
            int amplia = inteira ? 1 : 3;
            Size alvo = Caber(recorte.Width * amplia, recorte.Height * amplia, lado, tokens);
            using (Bitmap final = new Bitmap(alvo.Width, alvo.Height, PixelFormat.Format24bppRgb))
            using (MemoryStream ms = new MemoryStream())
            using (EncoderParameters ep = new EncoderParameters(1))
            {
                using (Graphics g = Graphics.FromImage(final))
                {
                    g.InterpolationMode = alvo == recorte.Size ? InterpolationMode.NearestNeighbor : InterpolationMode.HighQualityBicubic;
                    g.PixelOffsetMode = PixelOffsetMode.Half;
                    g.DrawImage(bmp, new Rectangle(Point.Empty, alvo), recorte, GraphicsUnit.Pixel);
                }
                byte[] cab = Encoding.ASCII.GetBytes(hash + b.Width.ToString("D5") + b.Height.ToString("D5") + alvo.Width.ToString("D5") + alvo.Height.ToString("D5"));
                ms.Write(cab, 0, cab.Length);
                ep.Param[0] = new EncoderParameter(System.Drawing.Imaging.Encoder.Quality, qualidade);
                ImageCodecInfo jpg = Array.Find(ImageCodecInfo.GetImageEncoders(), delegate(ImageCodecInfo c) { return c.MimeType == "image/jpeg"; });
                final.Save(ms, jpg, ep);
                Responder('J', ms.ToArray());
            }
        }
    }

    // ------------------------------------------------------------ ordens

    static void Executar(string linha)
    {
        bool ag = linha.StartsWith("@");
        string[] p = (ag ? linha.Substring(1) : linha).Split(' ');
        if (ag && "LMAWTK".IndexOf(p[0]) >= 0) GuardaPessoa();
        switch (p[0])
        {
            case "F":
                Foto(Area(p[1]), Rectangle.Empty, int.Parse(p[2]), int.Parse(p[3]), long.Parse(p[4]), p.Length > 5 ? p[5] : "", ag);
                if (ag) ultima = Cursor();
                return;
            case "Z":
                Rectangle b = Area(p[1]);
                Rectangle r = Rectangle.Intersect(Rectangle.FromLTRB(int.Parse(p[2]), int.Parse(p[3]), int.Parse(p[4]), int.Parse(p[5])), new Rectangle(0, 0, b.Width, b.Height));
                if (r.Width < 8 || r.Height < 8) throw new Exception("área pequena demais");
                Foto(b, r, int.Parse(p[6]), int.Parse(p[7]), long.Parse(p[8]), "", ag);
                return;
            case "J": Janelas(ag); return;
            case "N":
                StringBuilder s = new StringBuilder();
                foreach (Screen t in Screen.AllScreens) s.Append(t.Bounds.Width).Append('\t').Append(t.Bounds.Height).Append('\t').Append(t.Primary ? "principal" : "").Append('\n');
                Texto(s.ToString()); return;
            case "L":
                Point c = Ponto(p[1], p[3], p[4]);
                if (ag) GuardaMouse(c, p[2] == "e");
                Ir(c);
                uint baixo = p[2] == "d" ? 8u : p[2] == "m" ? 0x20u : 2u;
                for (int n = Math.Min(3, int.Parse(p[5])); n > 0; n--) { Mouse(baixo, 0); Mouse(baixo * 2, 0); Thread.Sleep(40); }
                break;
            case "M": Ir(Ponto(p[1], p[2], p[3])); break;
            case "A":
                Point de = Ponto(p[1], p[2], p[3]), ate = Ponto(p[1], p[4], p[5]);
                if (ag) { GuardaMouse(de, false); GuardaMouse(ate, false); }
                Ir(de); Mouse(2, 0);
                try
                {
                    Thread.Sleep(80);
                    for (int k = 1; k <= 12; k++) { Ir(new Point(de.X + (ate.X - de.X) * k / 12, de.Y + (ate.Y - de.Y) * k / 12)); Thread.Sleep(8); }
                    Thread.Sleep(80);
                }
                finally { Mouse(4, 0); }
                break;
            case "W":
                Point w = Ponto(p[1], p[2], p[3]);
                if (ag) GuardaMouse(w, true);
                Ir(w);
                if (int.Parse(p[4]) != 0) Mouse(0x800, int.Parse(p[4]) * 120);
                if (int.Parse(p[5]) != 0) Mouse(0x1000, int.Parse(p[5]) * 120);
                break;
            case "T":
                if (ag) GuardaTeclado(null);
                Digitar(Encoding.UTF8.GetString(Convert.FromBase64String(p[1])), ag); break;
            case "C":
                // Texto longo ou copiado no celular: pela area de transferencia, na hora, em vez de tecla por tecla.
                if (ag) throw new Exception("só a pessoa cola o texto do celular");
                Clipboard.SetText(Encoding.UTF8.GetString(Convert.FromBase64String(p[1])));
                Combo(new List<ushort> { 0x11, 0x56 }); break;
            case "K":
                string combo = p[1].ToLowerInvariant();
                if (ag) GuardaTeclado(combo);
                List<ushort> l = new List<ushort>();
                foreach (string t in combo.Split('+'))
                {
                    ushort v; int f;
                    if (Teclas.TryGetValue(t, out v)) l.Add(v);
                    else if (t.Length > 1 && t[0] == 'f' && int.TryParse(t.Substring(1), out f) && f >= 1 && f <= 12) l.Add((ushort)(0x6F + f));
                    else if (t.Length == 1 && VkKeyScan(t[0]) != -1) l.Add((ushort)(VkKeyScan(t[0]) & 0xFF));
                    else throw new Exception("tecla desconhecida: " + t);
                }
                Combo(l); break;
            case "G": Focar(new IntPtr(long.Parse(p[1])), ag); break;
            case "X": if (ag) throw new Exception("só a pessoa bloqueia o computador"); LockWorkStation(); break;
            case "P": SetThreadExecutionState(0x80000000u | uint.Parse(p[1])); break;
            default: throw new Exception("ordem desconhecida");
        }
        if (ag) ultima = Cursor();
        Responder('O', new byte[0]);
    }

    [STAThread]
    static void Main()
    {
        // Por monitor: com escalas diferentes em cada tela, os pixels da foto e os do mouse sao os mesmos.
        try { if (!SetProcessDpiAwarenessContext(new IntPtr(-4))) SetProcessDPIAware(); }
        catch (EntryPointNotFoundException) { SetProcessDPIAware(); }
        saida = Console.OpenStandardOutput();
        StreamReader ent = new StreamReader(Console.OpenStandardInput(), Encoding.ASCII);
        string linha;
        while ((linha = ent.ReadLine()) != null)
        {
            try { Executar(linha); }
            catch (FormatException) { Responder('E', Encoding.UTF8.GetBytes("ordem inválida")); }
            catch (IndexOutOfRangeException) { Responder('E', Encoding.UTF8.GetBytes("ordem inválida")); }
            catch (Exception e) { Responder('E', Encoding.UTF8.GetBytes(e.Message)); }
        }
    }
}
