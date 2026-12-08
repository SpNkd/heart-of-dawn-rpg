'use strict';
/* Редактор сюжета: правка сцен прямо в игре + AI-правка через локальный сервер. */

const ed = {
  root: null, select: null, json: null, status: null, instruction: null
};

function edStatus(msg, isError = false) {
  ed.status.textContent = msg;
  ed.status.style.color = isError ? '#e8543f' : '#8cd88c';
}

function edFillSelect() {
  ed.select.innerHTML = '';
  for (const id of Object.keys(STORY.scenes)) {
    const opt = document.createElement('option');
    opt.value = id;
    opt.textContent = `${id} — ${STORY.scenes[id].title || ''}`;
    ed.select.appendChild(opt);
  }
}

function edLoadScene() {
  const id = ed.select.value;
  ed.json.value = JSON.stringify(STORY.scenes[id], null, 2);
  edStatus(`Сцена «${id}» загружена в редактор.`);
}

function edParse() {
  try {
    return JSON.parse(ed.json.value);
  } catch (e) {
    edStatus(`Ошибка JSON: ${e.message}`, true);
    return null;
  }
}

function edSave() {
  const data = edParse();
  if (!data) return;
  const id = ed.select.value;
  STORY.scenes[id] = data;
  const over = JSON.parse(localStorage.getItem('dawnstory_override') || '{"scenes":{}}');
  over.scenes[id] = data;
  localStorage.setItem('dawnstory_override', JSON.stringify(over));
  edStatus(`Сцена «${id}» сохранена. Правка переживёт перезагрузку.`);
  if (mode === 'scene' && S && S.sceneId === id) playScene(id);
}

function edReset() {
  if (!confirm('Удалить все правки сюжета и вернуть оригинальный сценарий?')) return;
  localStorage.removeItem('dawnstory_override');
  location.reload();
}

function edExport() {
  const blob = new Blob([JSON.stringify({scenes: STORY.scenes}, null, 2)], {type: 'application/json'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'story-edited.json';
  a.click();
  edStatus('Сюжет экспортирован в story-edited.json.');
}

function edImport() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.json';
  input.onchange = async () => {
    const text = await input.files[0].text();
    try {
      const data = JSON.parse(text);
      Object.assign(STORY.scenes, data.scenes || data);
      localStorage.setItem('dawnstory_override', JSON.stringify({scenes: data.scenes || data}));
      edFillSelect();
      edStatus('Сюжет импортирован и сохранён.');
    } catch (e) {
      edStatus(`Ошибка импорта: ${e.message}`, true);
    }
  };
  input.click();
}

async function edAi() {
  const scene = edParse();
  if (!scene) return;
  const instruction = ed.instruction.value.trim();
  if (!instruction) { edStatus('Напиши инструкцию для ИИ.', true); return; }
  edStatus('ИИ думает над правкой...');
  $('ed-ai').disabled = true;
  try {
    const resp = await fetch('/api/ai', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({instruction, text: JSON.stringify(scene, null, 2)})
    });
    const data = await resp.json();
    if (!resp.ok || data.error) throw new Error(data.error || `HTTP ${resp.status}`);
    let cleaned = data.text.trim().replace(/^```(?:json)?/m, '').replace(/```$/m, '').trim();
    const parsed = JSON.parse(cleaned);
    ed.json.value = JSON.stringify(parsed, null, 2);
    edStatus('ИИ прислал правку — проверь и нажми «Сохранить правку».');
  } catch (e) {
    edStatus(`AI-правка не удалась: ${e.message}`, true);
  } finally {
    $('ed-ai').disabled = false;
  }
}

window.addEventListener('DOMContentLoaded', () => {
  ed.root = $('editor');
  ed.select = $('ed-scene');
  ed.json = $('ed-json');
  ed.status = $('ed-status');
  ed.instruction = $('ed-instruction');

  const open = () => {
    ed.root.classList.remove('hidden');
    edFillSelect();
    edLoadScene();
  };
  $('btn-editor').onclick = open;
  $('ed-close').onclick = () => ed.root.classList.add('hidden');
  ed.select.onchange = edLoadScene;
  $('ed-save').onclick = edSave;
  $('ed-reset').onclick = edReset;
  $('ed-export').onclick = edExport;
  $('ed-import').onclick = edImport;
  $('ed-ai').onclick = edAi;
});
