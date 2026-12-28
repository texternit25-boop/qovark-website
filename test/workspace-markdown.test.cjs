const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const renderer=require('../workspace-markdown.js'),render=renderer.render,html=fs.readFileSync(path.join(__dirname,'../qovark-workspace.html'),'utf8');
test('headings, emphasis, underline markers, strikes, quotes, rules and nested numbered lists render as HTML',()=>{
  const out=render('# Heading\n\n**Strong** and *italic* and __heavy__ and _emphasis_ and ~~removed~~\n\n> Quoted\n> second line\n\n---\n\n3. First\n   - nested\n   - item\n4. Next');
  assert.match(out,/<h1 class="ai-heading">Heading<\/h1>/);assert.match(out,/<strong>Strong<\/strong>/);assert.match(out,/<em>italic<\/em>/);assert.match(out,/<strong>heavy<\/strong>/);assert.match(out,/<em>emphasis<\/em>/);assert.match(out,/<s>removed<\/s>/);assert.match(out,/<blockquote class="ai-quote">/);assert.match(out,/<hr class="ai-section-divider">/);assert.match(out,/<ol start="3" class="ai-ordered-list">/);assert.match(out,/<ul class="ai-list">/);assert.doesNotMatch(out,/# Heading|\*\*Strong\*\*|&gt; Quoted/);
});
test('named links, bare links, query strings, underscores, parentheses and mailto are safe and clickable',()=>{
  const out=render('[Official source](https://example.com/a_(b)?q=hello&value=1) and https://example.org/my_file. <hello@example.net>');
  assert.match(out,/<a href="https:\/\/example.com\/a_\(b\)\?q=hello&amp;value=1" target="_blank" rel="noopener noreferrer" class="ai-link">Official source<\/a>/);
  assert.match(out,/<a href="https:\/\/example.org\/my_file"[^>]*>https:\/\/example.org\/my_file<\/a>\./);
  assert.match(out,/href="mailto:hello@example.net"/);
  assert.doesNotMatch(out,/\[Official source\]|<em>file/);
});
test('fenced, indented and inline code are escaped once, copied exactly and preserve literal stars',()=>{
  const source='<div data-value="A&B">★ C# * value</div>';
  const out=render('```html\n'+source+'\n```\n\nUse `a<b && b>c` and:\n\n    let x = "<tag>";');
  const encoded=out.match(/data-copy-code="([^"]+)"/)[1];
  assert.equal(decodeURIComponent(encoded),source+'\n');
  assert.match(out,/&lt;div data-value=&quot;A&amp;B&quot;&gt;★ C# \* value&lt;\/div&gt;/);
  assert.doesNotMatch(out,/&amp;lt;/);
  assert.match(out,/<code class="inline-code">a&lt;b &amp;&amp; b&gt;c<\/code>/);
  assert.equal((out.match(/class="ai-code-wrap"/g)||[]).length,2);
  assert.doesNotMatch(render('```js\nx();\n```',{copyCode:false}),/data-copy-code/);
});
test('tables keep wrappers, column alignments, inline formatting, links, and escaped pipes',()=>{
  const out=render('| Name | Score | Details |\n|:---|---:|:---:|\n| **A** | 9 | [link](https://example.org) |\n| B \\| C | 2 | `x` |');
  assert.match(out,/<div class="ai-table-region" role="region" aria-label="Scrollable data table" tabindex="0"><div class="ai-table-scroll"><table class="ai-markdown-table">/);
  assert.match(out,/<th[^>]*scope="col"[^>]*>/);
  assert.match(out,/text-align:right/);assert.match(out,/text-align:center/);assert.match(out,/<strong>A<\/strong>/);assert.match(out,/B \| C/);assert.match(out,/<code class="inline-code">x<\/code>/);
});
test('read-only checklist markers become visual checks without adding editable form inputs',()=>{
  const out=render('- [x] Finished\n- [ ] Waiting\n- Normal');
  assert.match(out,/aria-label="Completed item">✓<\/span> Finished/);
  assert.match(out,/aria-label="Incomplete item"><\/span> Waiting/);
  assert.doesNotMatch(out,/\[x\]|\[ \]|<input/);
});
test('math renders native MathML while currency and meaningful ordinary symbols remain exact',()=>{
  const out=render('Price $5 and $10. Formula $x^2+1$ and \\(a+b\\).\n\n$$\n\\frac{a}{b}\n$$\n\nC# and 2 × 3 = 6, ⭐ and A & B.');
  assert.match(out,/Price \$5 and \$10\./);assert.match(out,/<msup><mi>x<\/mi><mn>2<\/mn><\/msup>/);assert.match(out,/<mfrac>/);assert.match(out,/C# and 2 × 3 = 6, ⭐ and A &amp; B/);assert.equal((out.match(/<math xmlns=/g)||[]).length,3);
});
test('raw HTML, unsafe URL schemes, image URLs and untrusted LaTeX cannot execute or load media',()=>{
  const out=render('<script>alert(1)</script> <img src=x onerror=alert(1)>\n\n[bad](javascript:alert(1)) [data](data:text/html,evil)\n\n![remote](https://example.com/private.jpg)\n\n$\\href{javascript:alert(1)}{x}$');
  assert.doesNotMatch(out,/<script|<img|href=["']javascript:|href=["']data:|<[^>]+\sonerror=/i);
  assert.match(out,/&lt;script&gt;/);assert.match(out,/Image: remote/);
  assert.match(out,/href="https:\/\/example.com\/private.jpg"/);
});
test('decorative prefixes and broken formatting-only lines are cleaned but code and identifiers remain',()=>{
  const out=render('✦ Overview\n\n## Details\n\n**\n\nThe value of C# is 5 * 3.\n\n```txt\n★\n##\n```');
  assert.doesNotMatch(out,/✦ Overview|<p>\*\*<\/p>/);assert.match(out,/Overview/);assert.match(out,/C# is 5 \* 3/);assert.match(out,/★\n##/);
});
test('assistant surfaces share one renderer and stream paints are fenced and coalesced',()=>{
  assert.match(html,/window\.QovarkMarkdown\?\.render[\s\S]*?window\.QovarkMarkdown\.render\(source,options\)/);
  assert.match(html,/streamedMessageNode\.innerHTML=formatAIText\(streamedAnswerText,\{copyCode:false\}\)/);
  assert.match(html,/streamPaintTimer=setTimeout\(paintStream,80\)/);
  assert.match(html,/clearTimeout\(streamPaintTimer\)/);
  assert.match(html,/card\.draft\.innerHTML=formatAIText\(incoming,\{copyCode:false\}\)/);
  const copilot=fs.readFileSync(path.join(__dirname,'../workspace-copilot.js'),'utf8'),share=fs.readFileSync(path.join(__dirname,'../share.html'),'utf8');
  assert.match(copilot,/role==='assistant'&&root\.QovarkMarkdown\?\.render/);
  assert.match(share,/role==="assistant"&&window\.QovarkMarkdown\?\.render/);
});
