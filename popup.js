// 调用background script生成造句
async function generateSentences(word, context, originalSentence) {
  try {
    const response = await chrome.runtime.sendMessage({
      action: 'generateSentences',
      word: word,
      context: context,
      originalSentence: originalSentence
    });
    
    if (response.success) {
      return response.result;
    } else {
      return response.error || ['生成失败', '生成失败'];
    }
  } catch (error) {
    console.error('造句消息传递失败:', error);
    return ['生成失败', '生成失败'];
  }
}

// 翻译整句
async function translateSentence(sentence) {
  try {
    const response = await chrome.runtime.sendMessage({
      action: 'translateSentence',
      sentence: sentence
    });
    
    if (response.success) {
      return response.result;
    } else {
      return response.error || '翻译失败';
    }
  } catch (error) {
    console.error('句子翻译消息传递失败:', error);
    return '翻译失败';
  }
}

// 生成并显示造句
async function generateAndShowSentences(originalSentence, sentenceItem) {
  const word = originalSentence.selectedText;
  const context = originalSentence.sentence;
  
  // 显示加载状态
  const loadingDiv = document.createElement('div');
  loadingDiv.style.cssText = 'margin-top: 10px; padding: 10px; background: #f5f5f5; border-radius: 5px; font-size: 12px; color: #666;';
  loadingDiv.textContent = '正在生成造句...';
  sentenceItem.appendChild(loadingDiv);
  
  try {
    const generatedSentences = await generateSentences(word, context, originalSentence.sentence);
    loadingDiv.remove();
    
    const generatedContainer = document.createElement('div');
    generatedContainer.style.cssText = 'margin-top: 10px; padding: 10px; background: #f0f8ff; border-radius: 5px; border-left: 3px solid #2196f3;';
    
    const title = document.createElement('div');
    title.style.cssText = 'font-weight: bold; margin-bottom: 8px; color: #1976d2; font-size: 12px;';
    title.textContent = '生成的造句:';
    generatedContainer.appendChild(title);
    
    generatedSentences.forEach((sentence, index) => {
      const sentenceDiv = document.createElement('div');
      sentenceDiv.style.cssText = 'margin-bottom: 5px; padding: 5px; background: white; border-radius: 3px; cursor: pointer; font-size: 13px;';
      
      // 高亮显示原词
      const highlightedSentence = sentence.replace(
        new RegExp(word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'),
        `<span class="word-translator-highlight">${word}</span>`
      );
      sentenceDiv.innerHTML = highlightedSentence;
      
      // 点击显示翻译
      let translationDiv = null;
      sentenceDiv.addEventListener('click', async () => {
        if (translationDiv) {
          translationDiv.remove();
          translationDiv = null;
        } else {
          translationDiv = document.createElement('div');
          translationDiv.style.cssText = 'margin-top: 5px; padding: 5px; background: #e8f5e8; border-radius: 3px; font-size: 12px; color: #2e7d32;';
          translationDiv.textContent = '正在翻译...';
          sentenceDiv.appendChild(translationDiv);
          
          const translation = await translateSentence(sentence);
          translationDiv.textContent = `中文翻译: ${translation}`;
        }
      });
      
      generatedContainer.appendChild(sentenceDiv);
    });
    
    sentenceItem.appendChild(generatedContainer);
    
  } catch (error) {
    loadingDiv.textContent = '生成失败，请重试';
    console.error('生成造句失败:', error);
  }
}

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', function() {
  loadSavedSentences();
});

// 加载保存的句子
async function loadSavedSentences() {
  try {
    const result = await chrome.storage.local.get(null);
    const content = document.getElementById('content');
    const emptyState = document.getElementById('emptyState');
    
    // 过滤出句子数据
    const sentenceKeys = Object.keys(result).filter(key => key.startsWith('sentences_'));
    
    if (sentenceKeys.length === 0) {
      emptyState.style.display = 'block';
      return;
    }
    
    emptyState.style.display = 'none';
    content.innerHTML = '';
    
    // 按页面分组并按时间排序（最新在上）
    const pageGroups = [];
    for (const key of sentenceKeys) {
      const sentences = result[key];
      if (sentences && sentences.length > 0) {
        // 获取该页面最新的时间戳
        const latestTimestamp = Math.max(...sentences.map(s => new Date(s.pageInfo.timestamp).getTime()));
        pageGroups.push({ key, sentences, latestTimestamp });
      }
    }
    
    // 按最新时间戳排序
    pageGroups.sort((a, b) => b.latestTimestamp - a.latestTimestamp);
    
    // 创建页面组
    for (const group of pageGroups) {
      createPageGroup(group.sentences, group.key);
    }
    
  } catch (error) {
    console.error('加载数据失败:', error);
  }
}

// 创建页面分组
function createPageGroup(sentences, storageKey) {
  const content = document.getElementById('content');
  
  // 获取页面信息（从第一个句子中获取）
  const pageInfo = sentences[0].pageInfo;
  
  // 创建页面组容器
  const pageGroup = document.createElement('div');
  pageGroup.className = 'page-group';
  
  // 创建页面标题
  const pageTitle = document.createElement('div');
  pageTitle.className = 'page-title';
  pageTitle.textContent = pageInfo.title;
  pageTitle.addEventListener('click', () => {
    chrome.tabs.create({ url: pageInfo.url });
  });
  
  pageGroup.appendChild(pageTitle);
  
  // 按时间戳排序句子（最新在上）
  const sortedSentences = sentences.sort((a, b) => new Date(b.pageInfo.timestamp).getTime() - new Date(a.pageInfo.timestamp).getTime());
  
  // 创建句子列表
  sortedSentences.forEach(sentence => {
    const sentenceItem = document.createElement('div');
    sentenceItem.className = 'sentence-item';
    
    const sentenceContainer = document.createElement('div');
    sentenceContainer.style.display = 'flex';
    sentenceContainer.style.justifyContent = 'space-between';
    sentenceContainer.style.alignItems = 'flex-start';
    
    const sentenceContent = document.createElement('div');
    sentenceContent.style.flex = '1';
    
    const sentenceText = document.createElement('div');
    sentenceText.className = 'sentence-text';
    sentenceText.innerHTML = sentence.highlightedSentence;
    sentenceText.style.cursor = 'pointer';
    sentenceText.title = '点击翻译整句';
    
    // 添加点击高亮词显示翻译功能
    const highlightSpan = sentenceText.querySelector('.word-translator-highlight');
    if (highlightSpan && sentence.translation) {
      highlightSpan.style.cursor = 'pointer';
      highlightSpan.title = '点击查看单词翻译';
      
      let wordTranslationDiv = null;
      highlightSpan.addEventListener('click', (e) => {
        e.stopPropagation(); // 阻止事件冒泡
        if (wordTranslationDiv) {
          wordTranslationDiv.remove();
          wordTranslationDiv = null;
        } else {
          wordTranslationDiv = document.createElement('div');
          wordTranslationDiv.style.cssText = 'margin-top: 5px; padding: 5px; background: #e3f2fd; border-radius: 3px; font-size: 12px; color: #1976d2;';
          wordTranslationDiv.textContent = `单词翻译: ${sentence.translation}`;
          sentenceContent.appendChild(wordTranslationDiv);
        }
      });
    }
    
    // 添加点击整句翻译功能
    let sentenceTranslationDiv = null;
    sentenceText.addEventListener('click', async () => {
      if (sentenceTranslationDiv) {
        sentenceTranslationDiv.remove();
        sentenceTranslationDiv = null;
      } else {
        // 显示加载状态
        sentenceTranslationDiv = document.createElement('div');
        sentenceTranslationDiv.style.cssText = 'margin-top: 5px; padding: 5px; background: #f5f5f5; border-radius: 3px; font-size: 12px; color: #666;';
        sentenceTranslationDiv.textContent = '正在翻译整句...';
        sentenceContent.appendChild(sentenceTranslationDiv);
        
        try {
          const translation = await translateSentence(sentence.sentence);
          sentenceTranslationDiv.style.cssText = 'margin-top: 5px; padding: 5px; background: #e8f5e8; border-radius: 3px; font-size: 12px; color: #2e7d32;';
          sentenceTranslationDiv.textContent = `整句翻译: ${translation}`;
        } catch (error) {
          sentenceTranslationDiv.style.cssText = 'margin-top: 5px; padding: 5px; background: #ffebee; border-radius: 3px; font-size: 12px; color: #c62828;';
          sentenceTranslationDiv.textContent = '翻译失败';
        }
      }
    });
    
    const sentenceTime = document.createElement('div');
    sentenceTime.className = 'sentence-time';
    sentenceTime.textContent = formatTime(sentence.pageInfo.timestamp);
    
    sentenceContent.appendChild(sentenceText);
    sentenceContent.appendChild(sentenceTime);
    
    // 添加+号按钮
    const addButton = document.createElement('button');
    addButton.textContent = '+';
    addButton.style.cssText = 'background: #4285f4; color: white; border: none; border-radius: 50%; width: 24px; height: 24px; cursor: pointer; font-size: 14px; margin-left: 8px; flex-shrink: 0;';
    addButton.title = '生成造句';
    
    addButton.addEventListener('click', () => {
      generateAndShowSentences(sentence, sentenceItem);
    });
    
    sentenceContainer.appendChild(sentenceContent);
    sentenceContainer.appendChild(addButton);
    sentenceItem.appendChild(sentenceContainer);
    
    pageGroup.appendChild(sentenceItem);
  });
  
  // 添加清除按钮
  const clearButton = document.createElement('button');
  clearButton.className = 'clear-button';
  clearButton.textContent = '清除此页面记录';
  clearButton.addEventListener('click', async () => {
    console.log('清除按钮被点击，storageKey:', storageKey);
    try {
      await chrome.storage.local.remove([storageKey]);
      console.log('数据已从存储中移除');
      // 直接移除当前页面组的DOM元素
      pageGroup.remove();
      console.log('页面组已从界面移除');
    } catch (error) {
      console.error('清除操作失败:', error);
    }
  });
  
  pageGroup.appendChild(clearButton);
  content.appendChild(pageGroup);
}

// 格式化时间
function formatTime(timestamp) {
  const date = new Date(timestamp);
  const now = new Date();
  const diffMs = now - date;
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);
  
  if (diffMins < 1) {
    return '刚刚';
  } else if (diffMins < 60) {
    return `${diffMins}分钟前`;
  } else if (diffHours < 24) {
    return `${diffHours}小时前`;
  } else if (diffDays < 7) {
    return `${diffDays}天前`;
  } else {
    return date.toLocaleDateString('zh-CN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }
}

// 清除指定页面的数据
async function clearPageData(storageKey) {
  console.log('开始清除数据，storageKey:', storageKey);
  try {
    await chrome.storage.local.remove([storageKey]);
    console.log('数据已从存储中移除');
    await loadSavedSentences(); // 重新加载数据
    console.log('页面数据已重新加载');
  } catch (error) {
    console.error('清除数据失败:', error);
  }
}

// 监听存储变化，实时更新显示
chrome.storage.onChanged.addListener((changes, namespace) => {
  if (namespace === 'local') {
    loadSavedSentences();
  }
});