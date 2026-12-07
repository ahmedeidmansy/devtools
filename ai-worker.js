/* AI worker: runs a small open-weights LLM fully in the browser via WebLLM/WebGPU.
   Model weights download once from Hugging Face and stay in the browser cache. */
import * as webllm from 'https://esm.run/@mlc-ai/web-llm';

const MODEL = 'Llama-3.2-1B-Instruct-q4f16_1-MLC';
let enginePromise = null;

function getEngine() {
  if (!enginePromise) {
    enginePromise = webllm.CreateMLCEngine(MODEL, {
      initProgressCallback: function (p) {
        self.postMessage({ type: 'progress', progress: p.progress, text: p.text });
      },
    });
    enginePromise.catch(function () { enginePromise = null; }); // allow retry after a failed load
  }
  return enginePromise;
}

self.onmessage = async function (e) {
  const m = e.data;
  if (!m || m.type !== 'explain') return;
  try {
    const engine = await getEngine();
    self.postMessage({ type: 'ready' });
    const chunks = await engine.chat.completions.create({
      messages: [
        { role: 'system', content: m.system },
        { role: 'user', content: m.user },
      ],
      stream: true,
      max_tokens: 512,
      temperature: 0.2,
    });
    for await (const chunk of chunks) {
      const delta = chunk.choices && chunk.choices[0] && chunk.choices[0].delta && chunk.choices[0].delta.content;
      if (delta) self.postMessage({ type: 'token', text: delta });
    }
    self.postMessage({ type: 'done' });
  } catch (err) {
    self.postMessage({ type: 'error', message: String((err && err.message) || err) });
  }
};
