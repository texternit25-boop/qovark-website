/* QOVARK's shared, local-only response renderer. No model requests or remote media. */
(function(root,factory){
  if(typeof module==='object'&&module.exports) module.exports=factory(require('./vendor/markdown-it-15.2.2.min.js'),require('./vendor/katex-0.19.4.min.js'));
  else root.QovarkMarkdown=factory(root.markdownit,root.katex);
})(typeof globalThis!=='undefined'?globalThis:this,function(markdownit,katex){
  'use strict';
  const escape=value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const safeSource=value=>String(value??'').replace(/\r\n?/g,'\n');
  let md=null;
  if(typeof markdownit==='function'){
    md=markdownit({html:false,linkify:true,breaks:true,typographer:false,maxNesting:24});
    const defaultValidate=md.validateLink.bind(md);
    md.validateLink=url=>defaultValidate(url)&&/^(?:https?:\/\/|mailto:)/i.test(String(url));
    const rules=md.renderer.rules;
    const defaultToken=(tokens,idx,options,env,self)=>self.renderToken(tokens,idx,options);
    function cls(rule,name){
      const original=rules[rule]||defaultToken;
      rules[rule]=(tokens,idx,options,env,self)=>{tokens[idx].attrJoin('class',name);return original(tokens,idx,options,env,self);};
    }
    cls('heading_open','ai-heading');cls('blockquote_open','ai-quote');cls('bullet_list_open','ai-list');cls('ordered_list_open','ai-ordered-list');
    const linkOpen=rules.link_open||defaultToken;
    rules.link_open=(tokens,i,options,env,self)=>{
      const token=tokens[i];token.attrSet('target','_blank');token.attrSet('rel','noopener noreferrer');token.attrJoin('class','ai-link');
      return linkOpen(tokens,i,options,env,self);
    };
    // Remote images in model text must never trigger an automatic third-party fetch.
    rules.image=(tokens,i,options,env,self)=>{
      const token=tokens[i],alt=self.renderInlineAsText(token.children||[],options,env)||'Referenced image',src=token.attrGet('src')||'';
      return /^https?:\/\//i.test(src)&&md.validateLink(src)?'<a class="ai-link qv-image-reference" href="'+escape(src)+'" target="_blank" rel="noopener noreferrer">Image: '+escape(alt)+'</a>':'<span class="qv-image-reference">Image: '+escape(alt)+'</span>';
    };
    rules.code_inline=(tokens,i)=>'<code class="inline-code">'+escape(tokens[i].content)+'</code>';
    function codeBlock(token,env){
      const code=token.content,language=String(token.info||'').trim().split(/\s+/)[0],label=/^[a-z0-9_+#.-]{1,36}$/i.test(language)?language:'Code';
      const copy=env?.copyCode===false?'':'<button type="button" class="ai-copy-code" data-copy-code="'+escape(encodeURIComponent(typeof code.toWellFormed==='function'?code.toWellFormed():code))+'" aria-label="Copy code"><i class="fa-regular fa-copy" aria-hidden="true"></i> Copy</button>';
      return '<div class="ai-code-wrap"><div class="ai-code-head"><span>'+escape(label)+'</span>'+copy+'</div><pre class="ai-code"><code>'+escape(code)+'</code></pre></div>\n';
    }
    rules.fence=(tokens,i,options,env)=>codeBlock(tokens[i],env);
    rules.code_block=(tokens,i,options,env)=>codeBlock(tokens[i],env);
    rules.hr=()=>'<hr class="ai-section-divider">\n';
    rules.table_open=(tokens,i,options,env,self)=>{
      tokens[i].attrJoin('class','ai-markdown-table');
      return '<div class="ai-table-region" role="region" aria-label="Scrollable data table" tabindex="0"><div class="ai-table-scroll">'+self.renderToken(tokens,i,options);
    };
    rules.table_close=(tokens,i,options,env,self)=>self.renderToken(tokens,i,options)+'</div></div>\n';
    rules.th_open=(tokens,i,options,env,self)=>{tokens[i].attrSet('scope','col');return self.renderToken(tokens,i,options);};
    // Remove standalone broken markup and decorative prefixes only in prose.
    const ornaments='✦✧★☆✩✪✫✬✭✮✯✰✱✲✳✴✵✶✷✸✹✺✻✼✽';
    const prefix=new RegExp('^\\s*['+ornaments+']+\\s+(?=\\S)','u');
    md.core.ruler.after('inline','qovark_prose',state=>{
      for(let i=0;i<state.tokens.length;i++){
        const token=state.tokens[i];
        if(token.type==='paragraph_open'&&state.tokens[i+1]?.type==='inline'&&state.tokens[i+2]?.type==='paragraph_close'){
          const raw=state.tokens[i+1].content.trim();
          if(/^[#*]{1,6}$/.test(raw)||new RegExp('^['+ornaments+']+$','u').test(raw)){token.hidden=state.tokens[i+1].hidden=state.tokens[i+2].hidden=true;state.tokens[i+1].children=[];}
        }
        if(token.type==='inline'&&token.children?.[0]?.type==='text')token.children[0].content=token.children[0].content.replace(prefix,'');
        if(token.type==='list_item_open'){
          let j=i+1;if(state.tokens[j]?.type==='paragraph_open')j++;
          const inline=state.tokens[j],first=inline?.children?.[0];
          const task=first?.type==='text'&&first.content.match(/^\[([ xX])\]\s+/);
          if(task){
            first.content=first.content.slice(task[0].length);token.attrJoin('class','qv-task-list-item');
            const check=new state.Token('qv_task_check','',0);check.meta={checked:task[1].toLowerCase()==='x'};
            inline.children.unshift(check);
          }
        }
      }
    });
    rules.qv_task_check=(tokens,i)=>'<span class="qv-markdown-check" role="img" aria-label="'+(tokens[i].meta.checked?'Completed item':'Incomplete item')+'">'+(tokens[i].meta.checked?'✓':'')+'</span> ';
    // Math is static MathML: no external fonts, no trusted LaTeX commands, bounded expansion.
    const unescaped=(source,at)=>{let n=0;while(at>0&&source[--at]==='\\')n++;return n%2===0;};
    function mathInline(state,silent){
      const p=state.pos,src=state.src;let open,close,display=false;
      if(src.startsWith('\\(',p)){open='\\(';close='\\)';}
      else if(src.startsWith('\\[',p)){open='\\[';close='\\]';display=true;}
      else if(src.startsWith('$$',p)){open='$$';close='$$';display=true;}
      else if(src[p]==='$'&&src[p+1]&&!/\s/.test(src[p+1])&&(p===0||!/[\d$]/.test(src[p-1]))){open='$';close='$';}
      else return false;
      const start=p+open.length;
      let end=src.indexOf(close,start);
      while(end>=0&&!unescaped(src,end))end=src.indexOf(close,end+close.length);
      if(open==='$'&&end>=0&&(/\s/.test(src[end-1]||'')||/[\d$]/.test(src[end+1]||'')))return false;
      if(end<0||end===start||end-start>2000||(!display&&src.slice(start,end).includes('\n')))return false;
      const content=src.slice(start,end).trim();if(!content)return false;
      if(!silent){const token=state.push('qv_math','',0);token.content=content;token.meta={display};}
      state.pos=end+close.length;return true;
    }
    md.inline.ruler.before('escape','qovark_math',mathInline);
    md.block.ruler.before('fence','qovark_math_block',(state,startLine,endLine,silent)=>{
      const line=n=>state.src.slice(state.bMarks[n]+state.tShift[n],state.eMarks[n]);
      const first=line(startLine).trim(),open=first.startsWith('$$')?'$$':first.startsWith('\\[')?'\\[':null;
      if(!open)return false;
      const close=open==='$$'?'$$':'\\]';let pieces=[first.slice(open.length)],end=startLine,done=false;
      while(end<endLine&&end-startLine<60){
        const last=pieces.at(-1),trimmed=last.trimEnd();
        if(trimmed.endsWith(close)&&unescaped(trimmed,trimmed.length-close.length)){
          pieces[pieces.length-1]=trimmed.slice(0,-close.length);done=true;break;
        }
        end++;if(end>=endLine)break;pieces.push(line(end));
      }
      const content=pieces.join('\n').trim();if(!done||!content||content.length>2000)return false;
      if(silent)return true;
      const t=state.push('qv_math','',0);t.block=true;t.content=content;t.meta={display:true};t.map=[startLine,end+1];state.line=end+1;return true;
    },{alt:['paragraph','reference','blockquote','list']});
    rules.qv_math=(tokens,i)=>{
      const token=tokens[i],display=Boolean(token.meta?.display),tag=display?'div':'span';
      let math=escape(token.content);
      try{if(katex?.renderToString)math=katex.renderToString(token.content,{output:'mathml',displayMode:display,throwOnError:true,trust:false,strict:'ignore',maxExpand:150,maxSize:20});}catch{}
      return '<'+tag+' class="qv-rendered-math'+(display?' qv-math-block':'')+'">'+math+'</'+tag+'>';
    };
  }
  function render(source,options={}){
    const text=safeSource(source);
    if(!md)return '<div class="qv-markdown qv-plain-response">'+escape(text).replace(/\n/g,'<br>')+'</div>';
    try{return '<div class="qv-markdown">'+md.render(text,{copyCode:options.copyCode!==false})+'</div>';}
    catch{return '<div class="qv-markdown qv-plain-response">'+escape(text).replace(/\n/g,'<br>')+'</div>';}
  }
  return Object.freeze({render,escape});
});
