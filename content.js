// 全局变量
let popup = null;
let selectedText = '';
let selectedRange = null;

// API调用通过background script处理

// 检查词汇是否已保存
async function checkIfWordAlreadySaved(text) {
  try {
    const pageInfo = {
      title: document.title,
      url: window.location.href
    };
    const storageKey = `sentences_${pageInfo.title.replace(/[^a-zA-Z0-9\u4e00-\u9fa5]/g, '_')}`;
    
    const result = await chrome.storage.local.get([storageKey]);
    const existingData = result[storageKey] || [];
    
    // 检查是否存在相同的选中文本
    return existingData.some(entry => entry.selectedText.toLowerCase() === text.toLowerCase());
  } catch (error) {
    console.error('检查保存状态失败:', error);
    return false;
  }
}

// 调用background script进行翻译
async function translateText(text, context = null) {
  try {
    const response = await chrome.runtime.sendMessage({
      action: 'translate',
      text: text,
      context: context
    });
    
    if (response.success) {
      return response.result;
    } else {
      return response.error || '翻译失败';
    }
  } catch (error) {
    console.error('翻译消息传递失败:', error);
    return '翻译失败';
  }
}



// 创建浮动弹窗
async function createPopup(isAlreadySaved = false, text = null) {
  if (popup) {
    popup.remove();
  }
  
  popup = document.createElement('div');
  popup.className = 'word-translator-popup';
  
  if (isAlreadySaved) {
    // 如果已保存，显示提示信息
    popup.innerHTML = `
      <div class="translator-content">
        <div style="color: #4caf50;">✓ 已保存到本地存储</div>
      </div>
    `;
  } else {
    // 如果未保存，显示翻译和添加按钮
    popup.innerHTML = `
      <div class="translator-content">
        <div id="translation-text">正在翻译...</div>
      </div>
      <div class="translator-actions">
        <button class="add-button">+</button>
      </div>
    `;
    
    // 获取翻译
     const translationElement = popup.querySelector('#translation-text');
     try {
       const sentence = getSentenceFromSelection();
       const currentText = text || selectedText;
       const translation = await translateText(currentText, sentence);
       translationElement.textContent = translation;
     } catch (error) {
       translationElement.textContent = '翻译失败';
       console.error('翻译失败:', error);
     }
    
    // 添加点击事件
    const addButton = popup.querySelector('.add-button');
    addButton.addEventListener('click', handleAddButtonClick);
  }
  
  document.body.appendChild(popup);
}

// 显示弹窗
async function showPopup(x, y, isAlreadySaved = false, text = null) {
  await createPopup(isAlreadySaved, text);
  
  popup.style.left = x + 'px';
  popup.style.top = y + 'px';
  popup.classList.add('show');
}

// 隐藏弹窗
function hidePopup() {
  if (popup) {
    popup.classList.remove('show');
  }
}

// 获取选中文本所在的完整句子
function getSentenceFromSelection() {
  if (!selectedRange) return '';
  
  const container = selectedRange.commonAncestorContainer;
  const fullText = container.nodeType === Node.TEXT_NODE ? container.textContent : container.textContent;
  
  if (!fullText) return selectedText;
  
  const selectedStart = selectedRange.startOffset;
  const selectedEnd = selectedRange.endOffset;
  
  // 向前查找句子开始
  let sentenceStart = 0;
  for (let i = selectedStart - 1; i >= 0; i--) {
    const char = fullText[i];
    if (char === '.' || char === '!' || char === '?' || char === '。' || char === '！' || char === '？') {
      sentenceStart = i + 1;
      break;
    }
  }
  
  // 向后查找句子结束
  let sentenceEnd = fullText.length;
  for (let i = selectedEnd; i < fullText.length; i++) {
    const char = fullText[i];
    if (char === '.' || char === '!' || char === '?' || char === '。' || char === '！' || char === '？') {
      sentenceEnd = i + 1;
      break;
    }
  }
  
  const sentence = fullText.substring(sentenceStart, sentenceEnd).trim();
  return sentence;
}

// 处理添加按钮点击
async function handleAddButtonClick() {
  const sentence = getSentenceFromSelection();
  if (!sentence || !selectedText) return;
  
  // 创建高亮版本的句子
  const highlightedSentence = sentence.replace(
    new RegExp(selectedText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'),
    `<span class="word-translator-highlight">${selectedText}</span>`
  );
  
  // 获取翻译结果
  const translation = await translateText(selectedText);
  
  // 获取当前页面信息
  const pageInfo = {
    title: document.title,
    url: window.location.href,
    timestamp: new Date().toISOString()
  };
  
  // 存储数据
  const storageKey = `sentences_${pageInfo.title.replace(/[^a-zA-Z0-9\u4e00-\u9fa5]/g, '_')}`;
  
  try {
    const result = await chrome.storage.local.get([storageKey]);
    const existingData = result[storageKey] || [];
    
    const newEntry = {
      selectedText: selectedText,
      sentence: sentence,
      highlightedSentence: highlightedSentence,
      translation: translation, // 保存翻译结果
      pageInfo: pageInfo,
      id: Date.now().toString()
    };
    
    existingData.push(newEntry);
    
    await chrome.storage.local.set({ [storageKey]: existingData });
    
    // 显示成功提示
    const content = popup.querySelector('.translator-content');
    content.innerHTML = '<div style="color: #4caf50;">✓ 已保存到本地存储</div>';
    
    setTimeout(() => {
      hidePopup();
    }, 1500);
    
  } catch (error) {
    console.error('保存失败:', error);
    const content = popup.querySelector('.translator-content');
    content.innerHTML = '<div style="color: #f44336;">✗ 保存失败</div>';
  }
}

// 监听鼠标选择事件
document.addEventListener('mouseup', function(event) {
  setTimeout(async () => {
    const selection = window.getSelection();
    const text = selection.toString().trim();
    
    if (text && text.length > 0) {
      selectedText = text;
      selectedRange = selection.getRangeAt(0).cloneRange();
      
      // 获取鼠标位置
      const rect = selection.getRangeAt(0).getBoundingClientRect();
      const x = rect.right + window.scrollX + 10;
      const y = rect.top + window.scrollY - 10;
      
      // 每次都显示翻译，不检查是否已保存
      await showPopup(x, y, false, text);
    } else {
      hidePopup();
    }
  }, 10);
});

// 点击其他地方隐藏弹窗
document.addEventListener('click', function(event) {
  if (popup && !popup.contains(event.target)) {
    hidePopup();
  }
});

// 页面滚动时隐藏弹窗
document.addEventListener('scroll', function() {
  hidePopup();
});