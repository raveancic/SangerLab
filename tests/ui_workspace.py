from pathlib import Path
from playwright.sync_api import sync_playwright
import argparse
import shutil
parser=argparse.ArgumentParser(description='Exercise the SangerLab workspace using a locally supplied, known-good AB1 read of at least 150 bases. Requires Playwright and Chromium.')
parser.add_argument('ab1',type=Path,help='Known-good AB1 file (e.g. Example7.ab1); no sample data are included in this repository.')
parser.add_argument('--chromium',default=shutil.which('chromium'),help='Chromium executable path, if using system Chromium.')
args=parser.parse_args()
root=Path(__file__).resolve().parents[1]
data=args.ab1.read_bytes()
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=args.chromium,headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
    page=browser.new_page(viewport={'width':1200,'height':1000})
    errors=[];page.on('pageerror',lambda e: errors.append(str(e)))
    page.set_content((root/'index.html').read_text(),wait_until='load')
    page.locator('#ab1-file').set_input_files([{'name':name,'mimeType':'application/octet-stream','buffer':data} for name in ['A.ab1','B.ab1','C.ab1']])
    page.wait_for_function("() => document.querySelectorAll('#read-select option').length===3 && !document.querySelector('#analyze').disabled")
    def analyze():
        page.locator('#analyze').click()
        page.wait_for_function('() => window.SangerLab.getReport()!==null',timeout=120000)
        return page.evaluate('window.SangerLab.getReport()')
    a=analyze();assert a['analysis']['summary']['accepted']
    assert page.locator('#trace-read-select').input_value()=='0'
    page.locator('#trace-read-select').select_option('1')
    assert page.locator('#result-read-select').input_value()=='1'
    assert page.evaluate('window.SangerLab.getReport()') is None
    b=analyze();assert b['analysis']==a['analysis']
    assert page.locator('#comparison-reads input:checked').count()==2
    assert page.locator('#compare-tracks canvas:visible').count()==2
    page.locator('#compare-none').click();assert page.locator('#comparison-reads input:checked').count()==0
    assert not page.locator('#comparison-controls').is_visible()
    page.locator('#compare-all').click();assert page.locator('#compare-tracks canvas:visible').count()==2
    page.locator('#comparison-reads input').nth(1).uncheck();assert page.locator('#compare-tracks canvas:visible').count()==0
    page.locator('#result-read-select').select_option('0');assert page.locator('#trace-read-select').input_value()=='0'
    assert page.evaluate('window.SangerLab.getReport().analysis')==a['analysis']
    assert page.locator('#comparison-reads input:checked').count()==1
    page.locator('#compare-all').click()
    page.locator('#result-read-select').select_option('2')
    page.locator('#trim-start').fill('140');page.locator('#trim-end').fill('149')
    c=analyze();assert not c['analysis']['summary']['accepted'];assert c['analysis']['summary']['readLength']==10
    assert 'Lunghezza dopo trimming' in page.locator('#status').inner_text()
    assert '≥ 50' in page.locator('#alignment-diagnostics').inner_text()
    assert page.locator('#trace-provisional').is_visible()
    assert 'visualizzazione provvisoria' in page.locator('#trace-provisional').inner_text()
    assert page.locator('#jump-coordinate option[value=rcrs]').is_enabled()
    mapped=next(col for col in c['analysis']['columns'] if col['rcrsPos'] is not None and col['readIndex0'] is not None)
    page.locator('#jump-coordinate').select_option('rcrs')
    page.locator('#jump-base').fill(str(mapped['rcrsPos']));page.locator('#jump-button').click()
    assert 'Coordinate e confronto con la reference provvisori.' in page.locator('#base-inspector').inner_text()
    assert page.locator('#jump-base').input_value()==str(mapped['rcrsPos'])
    assert page.locator('#comparison-reads input').nth(2).is_enabled()
    assert not page.locator('#comparison-reads input').nth(2).is_checked()
    assert page.locator('#compare-tracks canvas:visible').count()==2
    page.locator('#comparison-reads input').nth(2).check()
    assert page.locator('#compare-tracks canvas:visible').count()==3
    assert page.locator('#compare-provisional').is_visible()
    assert 'Confronto provvisorio' in page.locator('.compare-track.provisional h3').inner_text()
    page.locator('#compare-position').fill(str(mapped['rcrsPos']));page.locator('#compare-go').click()
    assert 'Confronto provvisorio' in page.locator('#compare-inspector').inner_text()
    assert page.evaluate('window.SangerLab.getReport().analysis')==c['analysis']
    page.locator('#language-select').select_option('en');assert 'Length after trimming' in page.locator('#status').inner_text();assert 'Failed' in page.locator('#alignment-diagnostics').inner_text()
    assert 'provisional display' in page.locator('#trace-provisional').inner_text()
    assert '3 of 3 eligible reads selected' in page.locator('#compare-selection-count').inner_text()
    page.locator('#result-read-select').select_option('1');assert not page.locator('#alignment-diagnostics').is_visible();assert not page.locator('#trace-provisional').is_visible()
    assert page.evaluate('window.SangerLab.getReport().analysis')==a['analysis']
    page.locator('#trace-read-select').select_option('2');assert page.locator('#alignment-diagnostics').is_visible()
    assert 'Length after trimming' in page.locator('#status').inner_text()
    page.locator('#language-select').select_option('it')
    # Force a rejected reverse alignment of a short segment and inspect its orientation.
    page.locator('#orientation').select_option('reverse')
    reverse=analyze();assert not reverse['analysis']['summary']['accepted']
    assert reverse['analysis']['orientation']=='reverse'
    assert page.locator('#trace-provisional').is_visible()
    if reverse['analysis']['summary']['referenceSpan']>0:
        assert 'reverse complement' in page.locator('#trace-alignment-note').inner_text()
    assert page.locator('#comparison-reads input').nth(2).is_enabled()
    assert page.locator('#compare-tracks canvas:visible').count()==3
    page.locator('#comparison-reads input').nth(2).uncheck()
    assert not page.locator('#compare-provisional').is_visible()
    page.locator('#compare-all').click()
    assert page.locator('#compare-provisional').is_visible()
    # Low-identity real signal, retaining a deliberately poor-quality prefix.
    page.locator('#orientation').select_option('auto')
    page.locator('#trim-start').fill('1');page.locator('#trim-end').fill('43')
    poor=analyze();assert not poor['analysis']['summary']['accepted']
    assert poor['analysis']['summary']['identity']<.8
    assert page.locator('#comparison-reads input').nth(2).is_enabled()
    page.locator('#comparison-reads input').nth(1).uncheck()
    assert page.locator('#compare-tracks canvas:visible').count()==2
    assert page.locator('#compare-provisional').is_visible()
    page.locator('#compare-count').select_option('5')
    mapped=next(col for col in poor['analysis']['columns'] if col['rcrsPos'] is not None and col['readIndex0'] is not None)
    page.locator('#compare-position').fill(str(mapped['rcrsPos']));page.locator('#compare-go').click()
    assert 'Confronto provvisorio' in page.locator('#compare-inspector').inner_text()
    assert str(mapped['rcrsPos']) in page.locator('#compare-inspector').inner_text()
    # All track canvases have the same horizontal scale and position.
    boxes=[canvas.bounding_box() for canvas in page.locator('#compare-tracks canvas').all()]
    assert len({(b['x'],b['width']) for b in boxes})==1
    assert page.evaluate('window.SangerLab.getReport().analysis')==poor['analysis']
    page.locator('#language-select').select_option('en')
    assert 'Provisional comparison' in page.locator('#compare-provisional').inner_text()
    assert 'Provisional comparison' in page.locator('.compare-track.provisional h3').inner_text()
    print('Low identity comparison verified:',poor['analysis']['summary']['identity'])
    print('Browser checks passed; page errors:',errors)
    assert not errors
    browser.close()
