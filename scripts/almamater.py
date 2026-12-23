#!/usr/bin/env python3
"""Jornais digitalizados da Alma Mater (Universidade de Coimbra, coleção «República Digital»,
https://almamater.uc.pt/republica), sem browser: juntar o texto (OCR) de um jornal inteiro,
procurar nomes nele e recortar a página para ler a notícia.

  python3 scripts/almamater.py jornais                    os jornais da coleção e o número de cada um
  python3 scripts/almamater.py lista  <jornal>            os números do jornal (id, título e data) → items.tsv
  python3 scripts/almamater.py tomos  <jornal>            o PDF de cada tomo («Obra Completa») → tomos.tsv
  python3 scripts/almamater.py corpus <jornal> [k de]     descarrega cada tomo, tira o texto e apaga o PDF → txt/
                                                          (k de: reparte os tomos por processos, p. ex. 0 2 e 1 2)
  python3 scripts/almamater.py procura <jornal> [-c N] [-t tomo] "expressão regular" ["outra" …]
        procura no texto, sem acentos nem maiúsculas e com a hifenização de fim de linha desfeita;
        dá o tomo, a página do PDF do tomo, as datas mais repetidas nessa página e N caracteres de contexto
  python3 scripts/almamater.py pag <jornal> <tomo> <página> "expressão" [cima baixo esq dir]
        recorta a página à volta de cada ocorrência da expressão e grava PNG em ver/ (margens em frações da página)
  python3 scripts/almamater.py pag <jornal> <tomo> <página> --caixa x0,y0,x1,y1    uma zona à escolha (0–1)
  python3 scripts/almamater.py pag <jornal> <tomo> <página> --cab                  o cabeçalho (data e número)
  python3 scripts/almamater.py guarda <jornal> <pasta>    copia os recortes de ver/ para a pasta, em JPEG

<jornal> é o número no endereço do jornal (…/republica/newspaper/<jornal>); <tomo> é o fim do nome do
PDF (1913-t4, 1930-m8…), como o `procura` o escreve. O link de cada número, para a fonte, é
https://almamater.uc.pt/republica/item/<id>, com o id de items.tsv.

O OCR mistura as colunas: o contexto do `procura` serve para decidir se vale a pena ver a imagem, não para
transcrever. O cabeçalho das páginas de dentro traz às vezes a data do número anterior: confirma a data na
primeira página do número.

Pasta de trabalho: $AM_DIR ou, por omissão, a pasta temporária do sistema + /almamater, com uma pasta por
jornal. Precisa de curl, do poppler (pdftotext, pdftoppm) e, para o `guarda`, de Pillow. Um pedido de cada
vez ao site: não corras descarregamentos em paralelo.
"""
import sys, os, re, glob, html, signal, subprocess, tempfile, time, unicodedata, collections
if hasattr(signal, 'SIGPIPE'): signal.signal(signal.SIGPIPE, signal.SIG_DFL)   # `… | head` sem erro
UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/126.0 Safari/537.36'
B = 'https://almamater.uc.pt/republica'
MESES = 'Janeiro Fevereiro Março Abril Maio Junho Julho Agosto Setembro Outubro Novembro Dezembro'.split()
RAIZ = os.environ.get('AM_DIR') or os.path.join(tempfile.gettempdir(), 'almamater')

def pasta(jornal, *sub):
    d = os.path.join(RAIZ, str(jornal), *sub); os.makedirs(d, exist_ok=True); return d
def norm(s):
    s = unicodedata.normalize('NFD', s)
    return ''.join(c for c in s if unicodedata.category(c) != 'Mn').lower()
def pagina(url, out):
    """Uma página do site, guardada em `out` para não se pedir duas vezes."""
    if os.path.exists(out) and os.path.getsize(out) > 2000: return open(out, encoding='utf8', errors='replace').read()
    for k in range(4):
        r = subprocess.run(['curl', '-sS', '-m', '120', '-L', '-A', UA, '-o', out, url], capture_output=True, text=True)
        if r.returncode == 0 and os.path.exists(out) and os.path.getsize(out) > 2000:
            time.sleep(1); return open(out, encoding='utf8', errors='replace').read()
        time.sleep(3 * (k + 1))
    sys.exit('falhou: ' + url)
def descarrega(url, out, mb=0, tent=8):
    """Um PDF, com retoma do que já veio; `mb` é o tamanho anunciado, para saber se chegou inteiro."""
    for k in range(tent):
        r = subprocess.run(['curl', '-sS', '-f', '-L', '-A', UA, '-C', '-', '--connect-timeout', '30', '--max-time', '3000',
                            '--speed-limit', '2000', '--speed-time', '120', '-o', out, url], capture_output=True, text=True)
        if r.returncode == 0 and os.path.exists(out) and os.path.getsize(out) > max(2000, mb * 1e6 * 0.9): return True
        time.sleep(10 * (k + 1))
    print(f'falhou {os.path.basename(out)}: {r.stderr.strip()[:120]}', flush=True); return False
def tsv(f):
    return [l.rstrip('\n').split('\t') for l in open(f, encoding='utf8')] if os.path.exists(f) else []
def rotulo(base):
    """UCSIB-GHC-169-1913-t4 → 1913-t4"""
    m = re.search(r'(\d{4}-[A-Za-z]*\d+)$', base); return m[1] if m else base
def base_de(nome): return nome.split('_0000')[0]
def data_de(titulo):
    m = re.search(r'(\d{4}), (\w+) (\d{1,2})', titulo)
    return (int(m[1]), MESES.index(m[2]) + 1 if m[2] in MESES else 0, int(m[3])) if m else None

def jornais():
    s = pagina(f'{B}/items?type=newspaper&_l=250', os.path.join(pasta('.'), 'jornais.html'))
    vistos = {}
    for i, t in re.findall(r'href="' + re.escape(B) + r'/newspaper/(\d+)"[^>]*>(.*?)</a>', s, flags=re.S):
        t = re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', html.unescape(t))).strip()
        if t: vistos.setdefault(i, t)
    for i, t in sorted(vistos.items(), key=lambda x: norm(x[1])): print(f'{i}\t{t}')

def lista(j):
    d = pasta(j); nums = {}
    for p in range(1, 200):
        s = pagina(f'{B}/newspaper/{j}?_p={p}&_l=250', f'{d}/lst{p}.html')
        novos = 0
        for i, t, quando in re.findall(r'<a class="card-title"\s+href="' + re.escape(B) + r'/item/(\d+)">\s*<h3[^>]*>([^<]*)</h3>.*?<div class="card-date">([^<]*)</div>', s, flags=re.S):
            if i in nums: continue
            t, quando = (re.sub(r'\s+', ' ', html.unescape(x)).strip() for x in (t, quando))
            nums[i] = t if data_de(t) else f'{t} {quando}'; novos += 1
        if not novos: break
    with open(f'{d}/items.tsv', 'w', encoding='utf8') as f:
        for i, t in nums.items(): f.write(f'{i}\t{t}\n')
    print(len(nums), 'números em', f'{d}/items.tsv')

def tomos(j):
    """Cada página de número tem o link do tomo inteiro: basta ver o primeiro número de cada mês e o último do ano."""
    d = pasta(j); pasta(j, 'it')
    nums = sorted((data_de(t), i, t) for i, t in tsv(f'{d}/items.tsv') if data_de(t))
    if not nums: sys.exit('corre primeiro: lista ' + str(j))
    amostra = {}
    for q, i, t in nums: amostra.setdefault(q[:2], i)
    for q, i, t in nums: amostra[(q[0], 13)] = i
    achados, mapa = {}, []
    for i in sorted(set(amostra.values()), key=int):
        s = pagina(f'{B}/item/{i}', f'{d}/it/{i}.html')
        for url, nome, mb in re.findall(r'href="(' + re.escape(B) + r'/download/[^"]+/([^"/]*Obra_Completa[^"]*\.pdf))"[^>]*>.*?([\d.]+)\s*MB', s, flags=re.S):
            achados.setdefault(nome, (html.unescape(url), mb)); mapa.append((i, base_de(nome)))
    with open(f'{d}/tomos.tsv', 'w', encoding='utf8') as f:
        for nome, (url, mb) in sorted(achados.items()): f.write(f'{nome}\t{mb}\t{url}\n')
    with open(f'{d}/amostra.tsv', 'w', encoding='utf8') as f:
        for i, b in mapa: f.write(f'{i}\t{b}\n')
    print(len(achados), 'tomos;', round(sum(float(v[1]) for v in achados.values())), 'MB')
    for nome, (url, mb) in sorted(achados.items()): print(rotulo(base_de(nome)), mb)

def corpus(j, k=0, de=1):
    d = pasta(j); pasta(j, 'txt'); pasta(j, 'pdf')
    lst = sorted(tsv(f'{d}/tomos.tsv'))
    if not lst: sys.exit('corre primeiro: tomos ' + str(j))
    for n, (nome, mb, url) in enumerate(lst):
        if n % de != k: continue
        b = base_de(nome); txt = f'{d}/txt/{b}.txt'; pdf = f'{d}/pdf/{b}.pdf'; t0 = time.time()
        if os.path.exists(txt) and os.path.getsize(txt) > 20000: continue
        if not descarrega(url, pdf, float(mb)): continue
        r = subprocess.run(['pdftotext', pdf, txt], capture_output=True, text=True)
        tam = os.path.getsize(txt) if os.path.exists(txt) else 0
        print(f'{rotulo(b)}: {os.path.getsize(pdf) / 1e6:.0f} MB em {time.time() - t0:.0f} s → {tam / 1e6:.1f} MB de texto'
              + (' (sem texto: o tomo não tem OCR)' if tam < 20000 else '') + (' ' + r.stderr.strip()[-80:] if r.returncode else ''), flush=True)
        os.remove(pdf)

def procura(j, args):
    ctx, tomo = 260, ''
    while args and args[0] in ('-c', '-t'):
        if args[0] == '-c': ctx = int(args[1])
        else: tomo = args[1]
        args = args[2:]
    limpa = lambda s: re.sub(r'\s+', ' ', re.sub(r'[-\u00ad]\s*\n\s*', '', norm(s)))
    mes = '|'.join(norm(m) for m in MESES)
    pats = [re.compile(limpa(a)) for a in args]; n = 0
    fich = sorted(glob.glob(f'{pasta(j, "txt")}/*.txt'))
    for f in fich:
        r = rotulo(os.path.basename(f)[:-4])
        if tomo and tomo not in r: continue
        for i, pg in enumerate(open(f, encoding='utf8', errors='replace').read().split('\f')):
            t = limpa(pg)
            for p in pats:
                for m in p.finditer(t):
                    datas = collections.Counter(re.findall(r'\b(\d{1,2}) de (' + mes + r') de (1[89]\d\d)', t)).most_common(3)
                    print(f'== {r} p.{i + 1} [' + '; '.join(f'{a} de {b} de {c} ×{k}' for (a, b, c), k in datas) + f'] «{m.group(0)}»')
                    print('   …' + t[max(0, m.start() - ctx):m.end() + ctx] + '…'); n += 1
    print(n, 'achados em', len(fich), 'tomos')

def parte_do_tomo(j, tomo, pag):
    """O PDF que tem a página: uma das partes do tomo, se o site as der, ou o tomo inteiro."""
    d = pasta(j); ver = pasta(j, 'ver')
    inteiro = [(base_de(n), float(mb), u) for n, mb, u in tsv(f'{d}/tomos.tsv') if base_de(n) == tomo or rotulo(base_de(n)) == tomo]
    if not inteiro: sys.exit(f'tomo {tomo} não está em tomos.tsv (corre: tomos {j})')
    b, mb, url = inteiro[0]
    for i in [i for i, bb in tsv(f'{d}/amostra.tsv') if bb == b][:6]:
        s = pagina(f'{B}/item/{i}', f'{pasta(j, "it")}/{i}.html')
        for u, p0, p1 in re.findall(r'href="(' + re.escape(B) + r'/download/[^"]+/' + re.escape(b) + r'_\d+_(\d+)-(\d+)_[^"/]*\.pdf)"', s):
            if int(p0) <= pag <= int(p1):
                pdf = f'{ver}/{rotulo(b)}_{p0}-{p1}.pdf'
                if not os.path.exists(pdf) and not descarrega(html.unescape(u), pdf, tent=4): sys.exit(1)
                return pdf, pag - int(p0) + 1
    pdf = f'{ver}/{rotulo(b)}.pdf'
    if not os.path.exists(pdf) and not descarrega(url, pdf, mb, tent=4): sys.exit(1)
    return pdf, pag

def pag(j, tomo, n, resto):
    ver = pasta(j, 'ver'); r = rotulo(tomo); pdf, k = parte_do_tomo(j, tomo, n)
    bb = f'{ver}/{r}_p{n}.bbox.html'
    if not os.path.exists(bb): subprocess.run(['pdftotext', '-f', str(k), '-l', str(k), '-bbox', pdf, bb], capture_output=True)
    s = open(bb, encoding='utf8', errors='replace').read()
    m = re.search(r'<page width="([0-9.]+)" height="([0-9.]+)"', s)
    if not m: sys.exit(f'o tomo {r} não tem a página {n}')
    pw, ph = float(m[1]), float(m[2]); e = 230 / 72
    ws = [(float(a), float(b), html.unescape(w)) for a, b, w in re.findall(r'<word xMin="([0-9.]+)" yMin="([0-9.]+)" xMax="[0-9.]+" yMax="[0-9.]+">([^<]*)</word>', s)]
    def recorta(x0, y0, x1, y1, suf):
        x0, y0, x1, y1 = max(0, x0), max(0, y0), min(1, x1), min(1, y1); out = f'{ver}/{r}_p{n}_{suf}'
        subprocess.run(['pdftoppm', '-f', str(k), '-l', str(k), '-r', '230', '-x', str(int(pw * x0 * e)), '-y', str(int(ph * y0 * e)),
                        '-W', str(int(pw * (x1 - x0) * e)), '-H', str(int(ph * (y1 - y0) * e)), '-gray', '-png', '-singlefile', pdf, out], capture_output=True)
        print(out + '.png', f'caixa={x0:.3f},{y0:.3f},{x1:.3f},{y1:.3f}')
    if resto and resto[0] == '--caixa': recorta(*map(float, resto[1].split(',')), 'cx' + re.sub(r'\W', '', resto[1])[:16])
    elif resto and resto[0] == '--cab': recorta(0, 0, 1, 0.13, 'cab')
    elif resto:
        so = lambda w: re.sub(r'[^a-z0-9]', '', norm(w))
        alvo = [so(a) for a in resto[0].split()]
        ac, ab, le, ld = (list(map(float, resto[1:5])) + [0.10, 0.20, 0.13, 0.17])[:4] if len(resto) == 5 else (0.10, 0.20, 0.13, 0.17)
        tk, i = [], 0   # as palavras da página, com as que o fim da linha partiu («Hen-» «riques») outra vez juntas
        while i < len(ws):
            x, y, w = ws[i]
            while w.endswith('-') and i + 1 < len(ws): i += 1; w = w[:-1] + ws[i][2]
            tk.append((x, y, so(w))); i += 1
        q = 0
        for i in range(len(tk)):
            if all(i + c < len(tk) and tk[i + c][2].startswith(a[:max(3, len(a) - 1)]) for c, a in enumerate(alvo)):
                q += 1; recorta(tk[i][0] / pw - le, tk[i][1] / ph - ac, tk[i][0] / pw + ld, tk[i][1] / ph + ab, f'a{q}')
        if not q: print(f'expressão não encontrada no OCR da página ({len(ws)} palavras): usa --caixa')
    else: sys.exit('falta a expressão, --caixa ou --cab')

def guarda(j, destino):
    from PIL import Image
    os.makedirs(destino, exist_ok=True); n = 0
    for f in sorted(glob.glob(f'{pasta(j, "ver")}/*.png')):
        out = os.path.join(destino, os.path.basename(f)[:-4] + '.jpg')
        if os.path.exists(out) and os.path.getmtime(out) >= os.path.getmtime(f): continue
        im = Image.open(f).convert('L')
        if max(im.size) > 2600: im.thumbnail((2600, 2600))
        im.save(out, 'JPEG', quality=75, optimize=True); n += 1
    print(n, 'recortes novos em', destino)

if __name__ == '__main__':
    a = sys.argv[1:]
    if not a or a[0] in ('-h', '--help'): sys.exit(__doc__)
    c = a[0]
    if c == 'jornais': jornais()
    elif len(a) < 2: sys.exit(__doc__)
    elif c == 'lista': lista(a[1])
    elif c == 'tomos': tomos(a[1])
    elif c == 'corpus': corpus(a[1], *(map(int, a[2:4]) if len(a) > 3 else ()))
    elif c == 'procura' and len(a) > 2: procura(a[1], a[2:])
    elif c == 'pag' and len(a) > 3: pag(a[1], a[2], int(a[3]), a[4:])
    elif c == 'guarda' and len(a) > 2: guarda(a[1], a[2])
    else: sys.exit(__doc__)
