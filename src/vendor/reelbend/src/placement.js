export const placementDefaults = Object.freeze({ positionX: 0, positionY: 0 });

function percentage(value) {
  if (typeof value !== 'number' && !(typeof value === 'string' && value.trim())) return 0;
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(-100, Math.min(100, Math.round(number))) : 0;
}

export function normalizePlacement(input) {
  return { positionX: percentage(input?.positionX), positionY: percentage(input?.positionY) };
}

const fields = [
  { key: 'positionX', label: 'Horizontal position' },
  { key: 'positionY', label: 'Vertical position' },
].map(field => Object.freeze({ ...field, type: 'range', min: -100, max: 100, step: 1, unit: '%', editorCategory: 'layout' }));

export function withPlacementControls(contract, groupId, editorGroupId = groupId) {
  const appendFields = (groups, id) => groups.map(group =>
    group.id === id ? { ...group, fields: [...group.fields, ...fields] } : group);
  const preserve = keys => [...(keys || []), 'positionX', 'positionY'];
  return {
    ...contract,
    groups: appendFields(contract.groups, groupId),
    ...(contract.editorGroups && { editorGroups: appendFields(contract.editorGroups, editorGroupId) }),
    presetPreservedFields: preserve(contract.presetPreservedFields),
    ...(contract.editorPresetPreservedFields && { editorPresetPreservedFields: preserve(contract.editorPresetPreservedFields) }),
  };
}

// Move the camera's film window. Rendering and picking share the same projection.
export function applyCameraPlacement(camera, width, height, options, progress = 1) {
  const x = (options.positionX || 0) * progress / 100;
  const y = (options.positionY || 0) * progress / 100;
  if (!x && !y) {
    camera.clearViewOffset();
    return;
  }
  const w = Math.max(1, width), h = Math.max(1, height);
  camera.setViewOffset(w, h, -w * x, -h * y, w, h);
}

// Scene dimensions can be zero for a spindle. Placement is measured against its viewport.
export function applyScenePlacement(scene, viewport, options) {
  const x = options.positionX || 0;
  const y = options.positionY || 0;
  scene.style.translate = x || y ? `${viewport.clientWidth * x / 100}px ${viewport.clientHeight * y / 100}px` : '';
}

// Moving the vanishing point by the same amount keeps every depth layer aligned.
export function alignPlacementLens(viewport, options, originX = 50) {
  const x = options.positionX || 0;
  const y = options.positionY || 0;
  viewport.style.perspectiveOrigin = x || y ? `${originX + x}% ${50 + y}%` : '';
}
