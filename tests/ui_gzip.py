"""Verify native gzip downloads against the plain FASTA bytes in Chromium."""
import argparse
import gzip
import shutil
from pathlib import Path
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('ab1', type=Path)
parser.add_argument('--chromium', default=shutil.which('chromium'))
args = parser.parse_args()
root = Path(__file__).resolve().parents[1]
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=args.chromium, headless=True,
                                args=['--no-sandbox', '--disable-dev-shm-usage'])
    page = browser.new_page(viewport={'width': 430, 'height': 932},
                            has_touch=True, accept_downloads=True)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.set_content((root / 'index.html').read_text(), wait_until='load')
    page.locator('#language-select').select_option('it')
    page.locator('#ab1-file').set_input_files({'name': 'test.ab1',
        'mimeType': 'application/octet-stream', 'buffer': args.ab1.read_bytes()})
    page.wait_for_function('() => !document.querySelector("#analyze").disabled')

    def analyze():
        page.locator('#analyze').click()
        page.wait_for_function('() => window.SangerLab.getReport()!==null && !document.querySelector("#ab1-file").disabled', timeout=120000)
        return page.evaluate('window.SangerLab.getReport()')

    def download(id):
        with page.expect_download() as result:
            page.locator('#'+id).click()
        item = result.value
        return item.suggested_filename, item.path().read_bytes()

    def verify_pair(plain_id, compressed_id, filename):
        name, plain = download(plain_id)
        gzname, compressed = download(compressed_id)
        assert name == filename and gzname == filename+'.gz', (name, gzname)
        assert compressed[:3] == b'\x1f\x8b\x08'
        assert gzip.decompress(compressed) == plain
        assert plain.startswith(b'>') and plain.endswith(b'\n')
        return plain

    report = analyze()
    assert report['version']=='1.2.2'
    assert report['analysis']['summary']['accepted']
    assert page.locator('#export-edited-gzip').is_disabled()
    assert page.locator('#export-edited-result-gzip').is_hidden()
    plain = verify_pair('export-fasta', 'export-fasta-gzip', 'test_trimmed.fasta')
    assert b''.join(plain.splitlines()[1:]).decode() == report['analysis']['sequence']
    i = report['trim']['start']+5
    page.locator('#jump-coordinate').select_option('ab1')
    page.locator('#jump-base').fill(str(i+1))
    page.locator('#jump-button').click()
    page.locator('#review-action').select_option('replace')
    page.locator('#review-value').fill('N')
    page.locator('#review-apply').click()
    reviewed = verify_pair('export-edited', 'export-edited-gzip', 'test_edited.fasta')
    assert reviewed == verify_pair('export-edited-result', 'export-edited-result-gzip', 'test_edited.fasta')
    assert reviewed != plain
    assert b''.join(reviewed.splitlines()[1:]).decode() == ''.join(page.locator('#review-preview').input_value().split())
    assert download('export-fasta')[1] == plain
    assert page.evaluate('window.SangerLab.getReport().analysis') == report['analysis']
    page.locator('#orientation').select_option('reverse')
    assert page.locator('#export-edited-gzip').is_disabled()
    reverse = analyze()
    assert reverse['analysis']['orientation']=='reverse'
    verify_pair('export-fasta', 'export-fasta-gzip', 'test_trimmed.fasta')
    verify_pair('export-edited', 'export-edited-gzip', 'test_edited.fasta')
    notes = page.locator('.ipad-export-note')
    assert notes.count() == 2
    assert all('senza decomprimerlo' in text for text in notes.all_text_contents())
    page.locator('#language-select').select_option('en')
    assert all('without decompressing it' in text for text in notes.all_text_contents())
    assert all('sequence content remains unchanged' in text for text in notes.all_text_contents())
    page.locator('#theme-toggle').click()
    assert notes.first.is_visible() and notes.last.is_visible()
    page.locator('#theme-toggle').click()
    page.locator('#language-select').select_option('it')
    assert all('senza decomprimerlo' in text for text in notes.all_text_contents())
    page.locator('#language-select').select_option('en')
    assert page.locator('#export-fasta-gzip').inner_text()=='Original FASTA (.fasta.gz)'
    assert page.locator('#export-edited-gzip').inner_text()=='Download reviewed FASTA (.fasta.gz)'
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    # Feature detection must leave ordinary FASTA export intact.
    page.evaluate('window.CompressionStream = undefined')
    messages = []
    def dismiss(dialog):
        messages.append(dialog.message)
        dialog.dismiss()
    page.once('dialog', dismiss)
    page.locator('#export-fasta-gzip').click()
    assert messages and 'not supported' in messages[0]
    assert download('export-fasta')[0] == 'test_trimmed.fasta'
    assert not errors, errors
    print('Original and edited gzip downloads: correct names, valid gzip, byte-identical decompression, forward/reverse, bilingual UI, 430px layout and unsupported-browser fallback verified.')
    browser.close()
