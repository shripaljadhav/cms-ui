import { apiDelete, apiGet, apiPatch, apiPost } from './api'
import { buildTenantQuery } from './tenantQuery'

export async function listCollections({ signal } = {}) {
  return apiGet(`/api/collections?${buildTenantQuery()}`, { signal })
}

export async function getCollection(id, { signal } = {}) {
  if (!id) throw new Error('Missing collection id')
  return apiGet(`/api/collections/${encodeURIComponent(id)}?${buildTenantQuery()}`, { signal })
}

export async function createCollection(body, { signal } = {}) {
  return apiPost(`/api/collections?${buildTenantQuery()}`, body, { signal })
}

export async function updateCollection(id, body, { signal } = {}) {
  if (!id) throw new Error('Missing collection id')
  return apiPatch(`/api/collections/${encodeURIComponent(id)}?${buildTenantQuery()}`, body, { signal })
}

export async function deleteCollection(id, { signal } = {}) {
  if (!id) throw new Error('Missing collection id')
  return apiDelete(`/api/collections/${encodeURIComponent(id)}?${buildTenantQuery()}`, { signal })
}

export async function addCollectionItem(collectionId, body, { signal } = {}) {
  if (!collectionId) throw new Error('Missing collection id')
  return apiPost(
    `/api/collections/${encodeURIComponent(collectionId)}/items?${buildTenantQuery()}`,
    body,
    { signal },
  )
}

export async function removeCollectionItem(collectionId, itemId, { signal } = {}) {
  if (!collectionId || !itemId) throw new Error('Missing collection or item id')
  return apiDelete(
    `/api/collections/${encodeURIComponent(collectionId)}/items/${encodeURIComponent(itemId)}?${buildTenantQuery()}`,
    { signal },
  )
}

export async function reorderCollectionItems(collectionId, itemIds, { signal } = {}) {
  if (!collectionId) throw new Error('Missing collection id')
  return apiPatch(
    `/api/collections/${encodeURIComponent(collectionId)}/items/reorder?${buildTenantQuery()}`,
    { itemIds },
    { signal },
  )
}

export async function duplicateCollection(id, { signal } = {}) {
  if (!id) throw new Error('Missing collection id')
  return apiPost(`/api/collections/${encodeURIComponent(id)}/duplicate?${buildTenantQuery()}`, {}, { signal })
}

export async function bulkAddCollectionItems(collectionId, contentIds, { signal } = {}) {
  if (!collectionId) throw new Error('Missing collection id')
  return apiPost(
    `/api/collections/${encodeURIComponent(collectionId)}/items/bulk?${buildTenantQuery()}`,
    { contentIds: Array.isArray(contentIds) ? contentIds : [] },
    { signal },
  )
}

export async function patchCollectionContentItem(collectionId, itemId, body, { signal } = {}) {
  if (!collectionId || !itemId) throw new Error('Missing collection or item id')
  return apiPatch(
    `/api/collections/${encodeURIComponent(collectionId)}/items/${encodeURIComponent(itemId)}?${buildTenantQuery()}`,
    body,
    { signal },
  )
}

export async function bulkAddCollectionChannelItems(collectionId, liveChannelIds, { signal } = {}) {
  if (!collectionId) throw new Error('Missing collection id')
  return apiPost(
    `/api/collections/${encodeURIComponent(collectionId)}/channel-items/bulk?${buildTenantQuery()}`,
    { liveChannelIds: Array.isArray(liveChannelIds) ? liveChannelIds : [] },
    { signal },
  )
}

export async function addCollectionChannelItem(collectionId, body, { signal } = {}) {
  if (!collectionId) throw new Error('Missing collection id')
  return apiPost(
    `/api/collections/${encodeURIComponent(collectionId)}/channel-items?${buildTenantQuery()}`,
    body,
    { signal },
  )
}

export async function removeCollectionChannelItem(collectionId, itemId, { signal } = {}) {
  if (!collectionId || !itemId) throw new Error('Missing collection or item id')
  return apiDelete(
    `/api/collections/${encodeURIComponent(collectionId)}/channel-items/${encodeURIComponent(itemId)}?${buildTenantQuery()}`,
    { signal },
  )
}

export async function reorderCollectionChannelItems(collectionId, itemIds, { signal } = {}) {
  if (!collectionId) throw new Error('Missing collection id')
  return apiPatch(
    `/api/collections/${encodeURIComponent(collectionId)}/channel-items/reorder?${buildTenantQuery()}`,
    { itemIds: Array.isArray(itemIds) ? itemIds : [] },
    { signal },
  )
}

export async function patchCollectionChannelItem(collectionId, itemId, body, { signal } = {}) {
  if (!collectionId || !itemId) throw new Error('Missing collection or item id')
  return apiPatch(
    `/api/collections/${encodeURIComponent(collectionId)}/channel-items/${encodeURIComponent(itemId)}?${buildTenantQuery()}`,
    body,
    { signal },
  )
}
