"""Regression on Example7.ab1, using its low-quality first 43 bases."""
from pathlib import Path
import argparse
import shutil
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('ab1', type=Path, help='Local Example7.ab1 fixture (not distributed).')
args = parser.parse_args()
root = Path(__file__).resolve().parents[1]
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=shutil.which('chromium'), headless=True, args=['--no-sandbox','--disable-dev-shm-usage'])
    page = browser.new_page(viewport={'width': 1200, 'height': 1000})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.set_content((root / 'index.html').read_text(), wait_until='load')
    page.locator('#ab1-file').set_input_files({'name':args.ab1.name,'mimeType':'application/octet-stream','buffer':args.ab1.read_bytes()})
    page.wait_for_function("() => !document.querySelector('#analyze').disabled")
    page.locator('#trim-start').fill('1')
    page.locator('#trim-end').fill('43')
    page.locator('#view-count').select_option('5')
    page.locator('#analyze').click()
    page.wait_for_function('() => window.SangerLab.getReport()!==null', timeout=120000)
    result = page.evaluate('window.SangerLab.getReport().analysis')
    assert not result['summary']['accepted'] and result['summary']['identity'] < .8
    assert result['summary']['referenceSpan'] > 0
    assert page.locator('#trace-provisional').is_visible()
    # Record actual canvas labels on redraw, without replacing the drawing logic.
    page.evaluate('''() => {
      window.traceLabels=[];
      const fill=CanvasRenderingContext2D.prototype.fillText;
      CanvasRenderingContext2D.prototype.fillText=function(text,...args){
        if(this.canvas.id==='trace-canvas')window.traceLabels.push(String(text));
        return fill.call(this,text,...args);
      };
    }''')
    i = next(i for i,v in enumerate(result['variants']) if v['type']=='SNP' and v['readPos'] is not None)
    variant = result['variants'][i]
    page.locator('#variants-body tr').nth(i).get_by_role('button').click()
    assert page.locator('#jump-base').input_value()==str(variant['readPos'])
    assert '*' in page.evaluate('window.traceLabels')
    assert str(variant['rcrsPos']) in page.locator('#base-inspector').inner_text()
    page.locator('#jump-coordinate').select_option('rcrs')
    page.locator('#jump-base').fill(str(variant['rcrsPos']))
    page.locator('#jump-button').click()
    assert page.locator('#jump-base').input_value()==str(variant['rcrsPos'])
    assert page.evaluate('window.SangerLab.getReport().analysis')==result
    assert not page.locator('.comparison-card').is_visible()
    page.locator('#language-select').select_option('en')
    assert 'provisional display' in page.locator('#trace-provisional').inner_text()
    assert not errors, errors
    print('Rejected alignment inspected:', result['summary']['identity'], 'candidate differences:', len(result['variants']), 'marker and coordinate jump verified')
    browser.close()
