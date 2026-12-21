(function () {
  window.mountWorkspaceUpload = function (input, title) {
    const field = document.createElement('div');
    field.className = 'workspace-upload';
    input.before(field);
    field.innerHTML = '<button type="button" class="page-action-btn"><i class="fa-solid fa-paperclip" aria-hidden="true"></i><span></span></button><ul></ul><small role="status"></small>';
    const choose = field.querySelector('button');
    const list = field.querySelector('ul');
    const status = field.querySelector('[role=status]');
    choose.querySelector('span').textContent = title;
    choose.onclick = () => input.click();
    input.classList.add('workspace-upload-input');
    input.tabIndex = -1;
    input.setAttribute('aria-label', title);
    input.addEventListener('invalid', () => {
      status.textContent = 'Select a file to continue.';
      choose.focus();
    });
    function paint() {
      const files = Array.from(input.files);
      choose.disabled = input.disabled;
      list.replaceChildren();
      for (const [index, file] of files.entries()) {
        const row = document.createElement('li');
        const label = document.createElement('span');
        const size = file.size < 1024 ? file.size + ' B' : file.size < 1048576 ?
          (file.size / 1024).toFixed(1) + ' KB' : (file.size / 1048576).toFixed(1) + ' MB';
        label.textContent = file.name + ' · ' + size;
        const remove = document.createElement('button');
        remove.type = 'button';
        remove.className = 'page-action-btn';
        remove.textContent = 'Remove';
        remove.setAttribute('aria-label', 'Remove ' + file.name);
        remove.disabled = input.disabled;
        remove.onclick = () => {
          const selection = new DataTransfer();
          files.forEach((item, i) => { if (i !== index) selection.items.add(item); });
          input.files = selection.files;
          input.dispatchEvent(new Event('change', {bubbles:true}));
          (list.children[index]?.lastElementChild || choose).focus();
        };
        row.append(label, remove);
        list.append(row);
      }
    }
    function selected() {
      paint();
      status.textContent = input.files.length ? 'Selected. Ready to upload.' : '';
    }
    input.addEventListener('change', selected);
    input.form?.addEventListener('reset', () => queueMicrotask(selected));
    new MutationObserver(paint).observe(input, {attributes:true,attributeFilter:['disabled']});
    selected();
    return text => { status.textContent = input.files.length ? text : ''; };
  };
})();
