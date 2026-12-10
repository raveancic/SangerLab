"""Regression checks for removing reads using a local known-good AB1 fixture."""
import argparse
import shutil
from pathlib import Path
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('ab1', type=Path)
parser.add_argument('--chromium', default=shutil.which('chromium'))
args = parser.parse_args()
root = Path(__file__).resolve().parents[1]
data = args.ab1.read_bytes()
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=args.chromium, headless=True,
                                args=['--no-sandbox', '--disable-dev-shm-usage'])
    page = browser.new_page(viewport={'width': 1200, 'height': 1000})
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.set_content((root / 'index.html').read_text(), wait_until='load')
    page.locator('#language-select').select_option('it')
    def load(names):
        page.locator('#ab1-file').set_input_files([
            {'name': name, 'mimeType': 'application/octet-stream', 'buffer': data}
            for name in names])
    def wait_count(n):
        page.wait_for_function('(n) => document.querySelectorAll("#read-select option").length===n && !document.querySelector("#ab1-file").disabled', arg=n)
    def analyze():
        page.locator('#analyze').click()
        page.wait_for_function('() => window.SangerLab.getReport()!==null && !document.querySelector("#ab1-file").disabled', timeout=120000)
        return page.evaluate('window.SangerLab.getReport().analysis')
    def remove(accept=True):
        messages = []
        def answer(dialog):
            messages.append(dialog.message)
            if accept: dialog.accept()
            else: dialog.dismiss()
        page.once('dialog', answer)
        page.locator('#remove-read').click()
        assert len(messages)==1
        return messages[0]
    load(['A.ab1', 'B.ab1', 'A.ab1']); wait_count(3)
    a = analyze(); assert a['summary']['accepted']
    page.locator('#sample-group').fill('sample-A')
    page.locator('#trace-read-select').select_option('1')
    page.locator('#trim-start').fill('1'); page.locator('#trim-end').fill('43')
    b = analyze(); assert not b['summary']['accepted']
    page.locator('#result-read-select').select_option('2')
    c = analyze(); assert c['summary']['accepted']
    page.locator('#compare-all').click()
    assert page.locator('#compare-tracks canvas:visible').count()==3
    page.locator('#read-select').select_option('1')
    assert 'B.ab1' in remove(False)
    wait_count(3)
    assert page.evaluate('window.SangerLab.getReport().analysis')==b
    assert 'B.ab1' in remove()
    wait_count(2)
    assert page.locator('#compare-tracks canvas:visible').count()==2
    assert not page.locator('#compare-provisional').is_visible()
    assert page.evaluate('window.SangerLab.getReport().analysis')==c
    assert page.locator('#read-select').input_value()=='1'
    assert page.locator('#result-read-select').input_value()=='1'
    page.locator('#language-select').select_option('en')
    assert 'Remove read' in page.locator('#remove-read').inner_text()
    assert 'Remove this read' in remove()
    wait_count(1)
    assert page.locator('#sample-group').input_value()=='sample-A'
    assert page.evaluate('window.SangerLab.getReport().analysis')==a
    assert page.locator('#compare-tracks canvas').count()==0
    assert not page.locator('#comparison-card').is_visible()
    remove(); wait_count(0)
    assert page.evaluate('window.SangerLab.getReport()') is None
    assert page.locator('#trace-empty').is_visible()
    assert page.locator('#result-empty').is_visible()
    assert page.locator('#analyze').is_disabled()
    assert page.locator('#remove-read').is_disabled()
    assert page.locator('#stat-length').inner_text()=='—'
    assert page.locator('#variants-body tr').count()==0
    assert page.locator('#read-name').inner_text()=='Sanger chromatogram'
    load(['A.ab1']); wait_count(1)
    assert analyze()==a
    assert not errors, errors
    print('Read removal, cancelled removal, duplicate filenames, provisional comparison, empty reset and reload verified.')
    browser.close()
