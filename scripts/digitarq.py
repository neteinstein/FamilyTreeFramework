#!/usr/bin/env python3
"""Digitarq (digitarq.arquivos.pt) pela API pública, sem browser: percorrer a hierarquia dos
arquivos distritais e descarregar as imagens dos livros, já recortadas para leitura.

  python3 scripts/digitarq.py ref  <código>              código de referência exato (PT/…/PRQ/…) → id, título, datas
  python3 scripts/digitarq.py kids <id> [de] [max]       filhos na hierarquia (séries de uma paróquia, livros de uma série)
  python3 scripts/digitarq.py busca "texto" [max] [arquivo]
        pesquisa livre (títulos e descrições: paróquias, passaportes, processos); max = quantos resultados
        mostrar (30 por omissão); arquivo = código de um arquivo (ADVIS, ADGRD…), para procurar só nesse
  python3 scripts/digitarq.py n    <id>                  quantas imagens tem o livro (0 = não digitalizado)
  python3 scripts/digitarq.py img  <id> <n> [partes] [largura]
        descarrega a imagem n (1 = primeira), tira a moldura preta e grava JPEG na pasta de trabalho
        partes: 1 = imagem inteira (por omissão; chega para ler o número, o lugar e o nome à margem);
                2 = duas metades (página esquerda e direita, ou cima e baixo), para ler um assento;
                4 = quartos, para letra miúda e averbamentos
        largura: largura máxima de cada recorte, em píxeis (1600 por omissão)

Pasta de trabalho: $DG_DIR ou, por omissão, a pasta temporária do sistema + /digitarq.
Precisa de curl e de Pillow (pip install pillow). Um pedido de cada vez: não corras em paralelo
contra o mesmo arquivo.
"""
import sys, os, json, subprocess, tempfile, time, urllib.parse
from PIL import Image
D = os.environ.get('DG_DIR') or os.path.join(tempfile.gettempdir(), 'digitarq')
os.makedirs(D, exist_ok=True)
UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/126.0 Safari/537.36'
B = 'https://digitarq.arquivos.pt'
def curl(url, out=None, tries=4):
    for k in range(tries):
        a = ['curl', '-sS', '-m', '120', '-A', UA, '-H', 'Accept: application/json, image/*', url]
        if out: a += ['-o', out]
        r = subprocess.run(a, capture_output=True)
        if r.returncode == 0 and (not out or os.path.getsize(out) > 1000): return r.stdout
        time.sleep(4 * (k + 1))
    sys.exit('falhou: ' + url)
def js(url): return json.loads(curl(url).decode('utf8', 'replace'))
def linha(r):
    v = lambda k: (r.get(k) or {}).get('value') if isinstance(r.get(k), dict) else r.get(k)
    t = ' / '.join(' '.join(x.get('value', '').split()) for x in (r.get('titles') or []))
    return ' | '.join(str(x) for x in [v('referenceCode'), t, f"{v('dateInitial')}..{v('dateFinal')}", v('descriptionLevel'), 'imagens=' + str(r.get('filesCount', r.get('hasImages', '?'))), r.get('id')])
def ficheiros(doc):
    cache = f'{D}/{doc}.files.json'
    if os.path.exists(cache): return json.load(open(cache))
    out, i = [], 0
    while True:
        j = js(f'{B}/api/rdigital/{doc}?fromIndex={i}&max=500')
        rs = j.get('results') or []
        out += [(r['id'], r['name']) for r in rs]
        if len(rs) < 500: break
        i += 500
    json.dump(out, open(cache, 'w'))
    return out
cmd = sys.argv[1] if len(sys.argv) > 1 else ''
if cmd == 'ref':
    ref = sys.argv[2]
    j = js(f'{B}/api/docs/search?descriptionLevel=&max=40&fromIndex=0&query=' + urllib.parse.quote(ref))
    hits = [r for r in j.get('results', []) if (r.get('referenceCode') or {}).get('value') == ref]
    for r in hits or j.get('results', [])[:8]: print(('' if hits else '(aprox.) ') + linha(r))
elif cmd == 'busca':
    mx = int(sys.argv[3]) if len(sys.argv) > 3 else 30; de = 0   # a API dá 10 resultados de cada vez
    arq = '&archiveCode=' + urllib.parse.quote(sys.argv[4]) if len(sys.argv) > 4 else ''
    while de < mx:
        j = js(f'{B}/api/docs/search?descriptionLevel=&max=10&fromIndex={de}&query=' + urllib.parse.quote(sys.argv[2]) + arq)
        rs = j.get('results') or []
        if not de: print('total', j.get('total'))
        for r in rs[:mx - de]: print(linha(r))
        de += len(rs)
        if not rs or de >= (j.get('total') or 0): break
elif cmd == 'kids':
    doc = sys.argv[2]; de = sys.argv[3] if len(sys.argv) > 3 else '0'; mx = sys.argv[4] if len(sys.argv) > 4 else '100'
    j = js(f'{B}/api/docs/details/{doc}?down=1&childrens={doc}&fromIndex={de}&max={mx}')
    c = j.get('children') or {}
    print('total', c.get('total'))
    for r in c.get('results', []): print(linha(r))
elif cmd == 'n':
    print(len(ficheiros(sys.argv[2])))
elif cmd == 'img':
    doc, n = sys.argv[2], int(sys.argv[3]); partes = int(sys.argv[4]) if len(sys.argv) > 4 else 1; larg = int(sys.argv[5]) if len(sys.argv) > 5 else 1600
    fs = ficheiros(doc)
    if not 1 <= n <= len(fs): sys.exit(f'o livro tem {len(fs)} imagens')
    fid, nome = fs[n - 1]
    raw = f'{D}/{doc[:8]}-{n}.orig.jpg'
    if not os.path.exists(raw): curl(f'{B}/rdigital/dissemination?fileId={fid}', raw)
    im = Image.open(raw).convert('RGB')
    # corta a moldura preta à volta do livro
    g = im.convert('L').resize((im.size[0] // 8, im.size[1] // 8)).point(lambda v: 255 if v > 70 else 0)
    bb = g.getbbox()
    if bb: im = im.crop((max(0, bb[0] * 8 - 16), max(0, bb[1] * 8 - 16), min(im.size[0], bb[2] * 8 + 16), min(im.size[1], bb[3] * 8 + 16)))
    W, H = im.size
    def grava(box, suf):
        c = im.crop(box); w, h = c.size
        if w > larg: c = c.resize((larg, round(h * larg / w)))
        p = f'{D}/{doc[:8]}-{n}{suf}.jpg'; c.save(p, quality=82); print(p)
    deitado = W > H * 1.1
    print(f'{nome} ({W}x{H}, {"duas páginas" if deitado else "uma página"}), imagem {n} de {len(fs)}')
    if partes == 1: grava((0, 0, W, H), '')
    elif partes == 2 and deitado: grava((0, 0, round(W * .53), H), '-a'); grava((round(W * .47), 0, W, H), '-b')
    elif partes == 2: grava((0, 0, W, round(H * .54)), '-a'); grava((0, round(H * .46), W, H), '-b')
    else:
        for suf, (x0, y0, x1, y1) in {'-a': (0, 0, .54, .54), '-b': (.46, 0, 1, .54), '-c': (0, .46, .54, 1), '-d': (.46, .46, 1, 1)}.items(): grava((round(W * x0), round(H * y0), round(W * x1), round(H * y1)), suf)
    if os.environ.get('DG_KEEP') != '1': os.remove(raw)  # DG_KEEP=1 guarda o original, para recortes à mão
else:
    print(__doc__)
