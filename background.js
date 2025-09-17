// Qwen API 配置
const QWEN_API_KEY = 'sk-531187423a7043e7b7586898d11d32ba';
const QWEN_API_URL = 'https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation';

// 监听来自content script和popup的消息
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'translate') {
    translateText(request.text, request.context).then(sendResponse);
    return true; // 保持消息通道开放
  } else if (request.action === 'generateSentences') {
    generateSentences(request.word, request.context, request.originalSentence).then(sendResponse);
    return true;
  } else if (request.action === 'translateSentence') {
    translateSentence(request.sentence).then(sendResponse);
    return true;
  }
});

// 翻译文本
async function translateText(text, context = null) {
  try {
    let prompt;
    if (context) {
      prompt = `请根据以下句子的上下文，翻译其中的单词"${text}"。\n\n句子："${context}"\n\n请只返回"${text}"在这个语境下最合适的中文翻译：`;
    } else {
      prompt = `请将以下英文单词翻译成中文，只返回翻译结果："${text}"`;
    }
    
    const response = await fetch(QWEN_API_URL, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${QWEN_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'qwen-turbo',
        input: {
          messages: [
            {
              role: 'user',
              content: prompt
            }
          ]
        },
        parameters: {
          max_tokens: 100,
          temperature: 0.3
        }
      })
    });
    
    const data = await response.json();
    console.log('翻译API响应:', data);
    // 尝试不同的响应格式
    if (data.output && data.output.text) {
      return { success: true, result: data.output.text.trim() };
    } else if (data.output && data.output.choices && data.output.choices[0]) {
      return { success: true, result: data.output.choices[0].message.content.trim() };
    }
    console.error('翻译API响应格式错误:', data);
    return { success: false, error: '翻译失败' };
  } catch (error) {
    console.error('翻译API调用失败:', error);
    return { success: false, error: '翻译失败' };
  }
}

// 调用Qwen API生成造句
async function generateSentences(word, context, originalSentence) {
  try {
    const response = await fetch(QWEN_API_URL, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${QWEN_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'qwen-turbo',
        input: {
          messages: [
            {
              role: 'user',
              content: `根据单词"${word}"在句子"${originalSentence}"中的含义和语境，请生成2个新的英文句子，这些句子中也要包含"${word}"这个词，并且使用相同的词义。请只返回这2个句子，每行一个，不要其他解释。`
            }
          ]
        },
        parameters: {
          max_tokens: 200,
          temperature: 0.7
        }
      })
    });
    
    const data = await response.json();
    console.log('造句API响应:', data);
    // 尝试不同的响应格式
    let content = '';
    if (data.output && data.output.text) {
      content = data.output.text.trim();
    } else if (data.output && data.output.choices && data.output.choices[0]) {
      content = data.output.choices[0].message.content.trim();
    }
    
    if (content) {
      const sentences = content.split('\n').filter(s => s.trim());
      return { success: true, result: sentences.slice(0, 2) };
    }
    console.error('造句API响应格式错误:', data);
    return { success: false, error: ['生成失败', '生成失败'] };
  } catch (error) {
    console.error('造句API调用失败:', error);
    return { success: false, error: ['生成失败', '生成失败'] };
  }
}

// 翻译整句
async function translateSentence(sentence) {
  try {
    const response = await fetch(QWEN_API_URL, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${QWEN_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'qwen-turbo',
        input: {
          messages: [
            {
              role: 'user',
              content: `请将以下英文句子翻译成中文，只返回翻译结果："${sentence}"`
            }
          ]
        },
        parameters: {
          max_tokens: 150,
          temperature: 0.3
        }
      })
    });
    
    const data = await response.json();
    console.log('句子翻译API响应:', data);
    // 尝试不同的响应格式
    if (data.output && data.output.text) {
      return { success: true, result: data.output.text.trim() };
    } else if (data.output && data.output.choices && data.output.choices[0]) {
      return { success: true, result: data.output.choices[0].message.content.trim() };
    }
    console.error('句子翻译API响应格式错误:', data);
    return { success: false, error: '翻译失败' };
  } catch (error) {
    console.error('句子翻译API调用失败:', error);
    return { success: false, error: '翻译失败' };
  }
}