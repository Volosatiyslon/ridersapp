#!/usr/bin/env python3
"""Пересборка дистрибутива в режиме preview.

`zeus build` создаёт production-пакет, а Zepp App в Developer Mode принимает
по QR только preview-пакеты. Скрипт берёт свежий .zab из dist/, выставляет
packageInfo.mode=preview в обоих бандлах, пересчитывает md5 zpk и
перезаписывает release/ridersapp-<версия>.zab.

Запуск после сборки:  python3 scripts/make_release.py [путь_к_zab]
"""
import hashlib
import json
import os
import sys
import time
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST = os.path.join(ROOT, 'dist')
RELEASE = os.path.join(ROOT, 'release')
TMP = '/tmp/riders_release_tmp'


def latest_zab():
    zabs = [os.path.join(DIST, f) for f in os.listdir(DIST) if f.endswith('.zab')]
    if not zabs:
        sys.exit('dist/ пуст: сначала выполни zeus build')
    return max(zabs, key=os.path.getmtime)


def read_zip_bytes(data):
    """Читает zip из байтов в словарь {имя: байты}."""
    with zipfile.ZipFile(os.path.join(TMP, 'in.bin'), 'w', zipfile.ZIP_DEFLATED) as z:
        z.writestr('in.bin', data)
    with zipfile.ZipFile(os.path.join(TMP, 'in.bin')) as z:
        return {i.filename: z.read(i.filename) for i in z.infolist()}


def patch_bundle(bundle_bytes):
    """Пересобирает вложенный zip (app-side.zip / device.zip) с mode=preview."""
    entries = read_zip_bytes(bundle_bytes)
    appjson = json.loads(entries['app.json'])
    pi = appjson.setdefault('packageInfo', {})
    pi['mode'] = 'preview'
    pi['timeStamp'] = int(time.time())
    entries['app.json'] = json.dumps(appjson, ensure_ascii=False, separators=(',', ':')).encode()
    out_path = os.path.join(TMP, 'out.bin')
    with zipfile.ZipFile(out_path, 'w', zipfile.ZIP_DEFLATED) as z:
        for fn, data in entries.items():
            z.writestr(fn, data)
    return open(out_path, 'rb').read()


def verify(out_path):
    with zipfile.ZipFile(out_path) as zab:
        manifest = json.loads(zab.read('manifest.json'))
        zpk_data = zab.read(manifest['zpks'][0]['name'])
    assert manifest['zpks'][0]['md5'] == hashlib.md5(zpk_data).hexdigest(), 'md5 mismatch'
    with zipfile.ZipFile(os.path.join(TMP, 'zpk_check.bin'), 'w', zipfile.ZIP_DEFLATED) as z:
        z.writestr('zpk.bin', zpk_data)
    with zipfile.ZipFile(os.path.join(TMP, 'zpk_check.bin')) as zpk:
        for name in zpk.namelist():
            if name.endswith('.zip'):
                entries = read_zip_bytes(zpk.read(name))
                mode = json.loads(entries['app.json'])['packageInfo']['mode']
                assert mode == 'preview', f'{name}: mode={mode}'
    return version_name(manifest)


def version_name(manifest):
    return manifest['zpks'][0]['version']['name']


def repack(src_path):
    os.makedirs(TMP, exist_ok=True)
    with zipfile.ZipFile(src_path) as zab:
        manifest = json.loads(zab.read('manifest.json'))
        zpk_name = manifest['zpks'][0]['name']
        zpk_bytes = zab.read(zpk_name)

    with zipfile.ZipFile(os.path.join(TMP, 'zpk.bin'), 'w', zipfile.ZIP_DEFLATED) as z:
        z.writestr('zpk.bin', zpk_bytes)
    with zipfile.ZipFile(os.path.join(TMP, 'zpk.bin')) as zpk:
        bundles = {i.filename: zpk.read(i.filename) for i in zpk.infolist()}

    for name in list(bundles):
        if name.endswith('.zip'):
            bundles[name] = patch_bundle(bundles[name])

    new_zpk = os.path.join(TMP, 'new.zpk')
    with zipfile.ZipFile(new_zpk, 'w', zipfile.ZIP_DEFLATED) as z:
        for fn, data in bundles.items():
            z.writestr(fn, data)
    md5 = hashlib.md5(open(new_zpk, 'rb').read()).hexdigest()
    new_zpk_name = md5 + '.zpk'
    final_zpk = os.path.join(TMP, new_zpk_name)
    os.rename(new_zpk, final_zpk)

    manifest['zpks'][0]['name'] = new_zpk_name
    manifest['zpks'][0]['md5'] = md5
    manifest['bundleInfo'] = {'zpm': '3.5.0', 'timeStamp': int(time.time())}
    mf = os.path.join(TMP, 'manifest.json')
    json.dump(manifest, open(mf, 'w'), ensure_ascii=False, separators=(',', ':'))

    out = os.path.join(RELEASE, f'ridersapp-{version_name(manifest)}.zab')
    if os.path.exists(out):
        os.remove(out)
    with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
        z.write(mf, 'manifest.json')
        z.write(final_zpk, new_zpk_name)

    verify(out)
    print('готово:', out, os.path.getsize(out), 'bytes, md5:', md5)


if __name__ == '__main__':
    src = sys.argv[1] if len(sys.argv) > 1 else latest_zab()
    print('источник:', src)
    repack(src)
