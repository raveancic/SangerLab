"""Browser regression for non-destructive manual editing of AB1 calls."""
import argparse
import base64
import json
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
    page = browser.new_page(viewport={'width': 1200, 'height': 1000}, accept_downloads=True)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.set_content((root / 'index.html').read_text(), wait_until='load')
    page.locator('#language-select').select_option('it')
    page.locator('#ab1-file').set_input_files([
        {'name': name, 'mimeType': 'application/octet-stream', 'buffer': data}
        for name in ['A.ab1', 'B.ab1']])
    page.wait_for_function('() => document.querySelectorAll("#read-select option").length===2 && !document.querySelector("#ab1-file").disabled')
    def analyze():
        page.locator('#analyze').click()
        page.wait_for_function('() => window.SangerLab.getReport()!==null && !document.querySelector("#ab1-file").disabled', timeout=120000)
        return page.evaluate('window.SangerLab.getReport()')
    def jump(i):
        page.locator('#jump-coordinate').select_option('ab1')
        page.locator('#jump-base').fill(str(i))
        page.locator('#jump-button').click()
    def action(kind, value=''):
        page.locator('#review-action').select_option(kind)
        if kind in ['before','after','replace']:
            page.locator('#review-value').fill(value)
        page.locator('#review-apply').click()
    def preview():
        return ''.join(page.locator('#review-preview').input_value().split())
    def get_download(id):
        with page.expect_download() as download:
            page.locator('#'+id).click()
        item = download.value
        return item.suggested_filename, item.path().read_text()
    def fasta(text):
        return ''.join(text.splitlines()[1:])
    a=analyze();r=a['analysis'];original=r['sequence'];start=a['trim']['start'];end=a['trim']['end']
    assert r['orientation']=='forward' and r['summary']['accepted']
    assert preview()==original and page.locator('#export-edited').is_disabled()
    # Correct a real candidate by selecting its original peak and entering a call.
    v=next(v for v in r['variants'] if v['type']=='SNP' and v['readPos']>start+2 and v['readPos']<end-2)
    i=v['readPos']-1;offset=i-start
    jump(i+1)
    # Click the actual called peak, rather than only testing the coordinate search.
    page.locator('#view-count').select_option('5')
    page.locator('#trace-canvas').scroll_into_view_if_needed()
    peak_x=page.evaluate("""([encoded,index])=>{
      const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
      const r=SangerAbif.parseAb1(bytes.buffer,'test.ab1');
      const lo=Number(document.querySelector('#trace-slider').value),hi=Math.min(lo+5,r.sequence.length);
      const p=r.peakPositions,pad=(p[hi-1]-p[lo])/(hi-lo-1)/2;
      const left=Math.max(0,p[lo]-pad),right=Math.min(r.sampleCount-1,p[hi-1]+pad);
      const width=document.querySelector('#trace-canvas').getBoundingClientRect().width-88;
      return 76+(p[index]-left)*width/(right-left);
    }""",[base64.b64encode(data).decode(),i])
    page.locator('#trace-canvas').click(position={'x':peak_x,'y':150})
    assert page.locator('#jump-base').input_value()==str(i+1)
    action('replace',v['ref']);expected=original[:offset]+v['ref']+original[offset+1:]
    assert preview()==expected
    assert page.locator('#base-inspector').inner_text().find('Base revisionata')>=0
    assert page.locator('#review-result-note').is_visible()
    assert page.evaluate('window.SangerLab.getReport().analysis')==r
    jump(i+2);action('delete');expected=expected[:offset+1]+expected[offset+2:]
    assert preview()==expected
    jump(i+3);action('before','AC');expected=expected[:offset+1]+'AC'+expected[offset+1:]
    assert preview()==expected
    name,text=get_download('export-edited');assert name=='A_edited.fasta' and fasta(text)==expected
    assert 'edited_alignment=not_recomputed' in text.splitlines()[0]
    assert fasta(get_download('export-fasta')[1])==original
    log=json.loads(get_download('export-edits')[1]);assert log['editedSequence']==expected and len(log['edits'])==3
    assert all(e['editedPhred'] is None for e in log['edits'])
    assert log['edits'][2]['betweenAB1']==[i+2,i+3]
    # Invalid calls are rejected; cancel and undo are non-destructive.
    action('replace','AZ');assert preview()==expected and 'IUPAC' in page.locator('#review-feedback').inner_text()
    page.locator('#review-undo').click();expected=expected[:offset+1]+expected[offset+3:];assert preview()==expected
    # Remove an actual candidate insertion in the supplied fixture, then undo.
    candidate=next(v for v in r['variants'] if v['type']=='INS')
    j=candidate['readPos']-1;pos=j-start-1 # one earlier base has already been removed
    jump(j+1);action('delete');assert preview()==expected[:pos]+expected[pos+1:]
    page.locator('#review-undo').click();assert preview()==expected
    # Per-read drafts survive read changes and original analysis remains exactly the same.
    page.locator('#trace-read-select').select_option('1');b=analyze();assert preview()==b['analysis']['sequence']
    page.locator('#result-read-select').select_option('0');assert preview()==expected
    # A new trim excludes an edit rather than shifting it to a new base.
    page.locator('#trim-start').fill(str(i+2));assert page.locator('#export-edited').is_disabled()
    new=analyze();assert page.locator('#review-count').inner_text().endswith('1 fuori trimming')
    assert len(preview())==len(new['analysis']['sequence'])-1
    page.locator('#trim-start').fill(str(start+1));analyze();assert preview()==expected
    # Force reverse to exercise orientation handling, even for rejected alignments.
    page.locator('#orientation').select_option('reverse');rev=analyze();assert rev['analysis']['orientation']=='reverse'
    comp=str.maketrans('ACGTRYSWKMBDHVN','TGCAYRSWMKVHDBN')
    rc=lambda s:s.translate(comp)[::-1]
    assert preview()==rc(expected)
    jump(i+1);action('replace','N');assert preview()==rc(expected[:offset]+'N'+expected[offset+1:])
    page.locator('#review-undo').click();assert preview()==rc(expected)
    # Review a deletion through its gap action, not through an invented peak.
    gap=page.get_by_role('button',name='Revisiona gap').first
    if gap.count():
        gap.click();assert page.locator('#review-action').input_value()=='after'
        selected=int(page.locator('#jump-base').input_value())
        assert page.locator('#review-value').input_value()==''
        assert not page.locator('#review-apply').is_disabled()
        before=preview();action('after','N');assert len(preview())==len(before)+1
        page.locator('#review-undo').click();assert preview()==before
    page.locator('#language-select').select_option('en');assert 'Manual sequence review' in page.locator('#review-title').inner_text()
    page.once('dialog',lambda dialog:dialog.accept());page.locator('#review-reset').click();assert preview()==rev['analysis']['sequence']
    assert page.locator('#export-edited').is_disabled()
    assert not errors, errors
    print('Manual SNP correction, erroneous call removal, gap insertion, original/edited FASTA download, edit JSON, undo, per-read draft, trimming, reverse, English and reset verified.')
    browser.close()
