import { mockAreas, mockCategories, mockServices } from './mockData';

export const fetchAreas = async () => {
  try {
    const res = await fetch('/api/v1/areas?area_type=district');
    if (res.ok) {
      const json = await res.json();
      if (json.success && json.data && json.data.length > 0) {
        return json.data;
      }
    }
  } catch (e) {
  }
  return mockAreas;
};

export const fetchCategories = async () => {
  try {
    const res = await fetch('/api/v1/categories');
    if (res.ok) {
      const json = await res.json();
      if (json.success && json.data && json.data.length > 0) {
        return json.data;
      }
    }
  } catch (e) {
  }
  return mockCategories;
};

export const fetchServices = async ({ keyword = '', category_id = '', area_id = '', service_mode = '' } = {}) => {
  try {
    const params = new URLSearchParams();
    if (keyword) params.append('q', keyword);
    if (category_id && category_id !== 'all') params.append('category_id', category_id);
    if (area_id && area_id !== 'all') params.append('area_id', area_id);
    if (service_mode && service_mode !== 'all') params.append('mode', service_mode);

    const res = await fetch(`/api/v1/services?${params.toString()}`);
    if (res.ok) {
      const json = await res.json();
      if (json.success && json.data) {
        const items = Array.isArray(json.data) ? json.data : json.data.data;
        if (items && items.length > 0) {
          return items;
        }
      }
    }
  } catch (e) {
  }

  let results = [...mockServices];
  if (category_id && category_id !== 'all') {
    results = results.filter((s) => s.category_id === Number(category_id));
  }
  if (service_mode && service_mode !== 'all') {
    results = results.filter((s) => s.service_mode === service_mode);
  }
  if (area_id && area_id !== 'all') {
    const selectedArea = mockAreas.find((a) => a.id === Number(area_id));
    if (selectedArea) {
      results = results.filter((s) => {
        if (s.coverage_districts && s.coverage_districts.includes(selectedArea.name)) {
          return true;
        }
        if (s.provider && s.provider.base_area_name === selectedArea.name) {
          return true;
        }
        return false;
      });
    }
  }
  if (keyword.trim()) {
    const q = keyword.toLowerCase().trim();
    results = results.filter((s) => {
      const matchTitle = s.title.toLowerCase().includes(q);
      const matchDesc = s.description.toLowerCase().includes(q);
      const matchCategory = (s.category_name || '').toLowerCase().includes(q);
      const matchProvider = (s.provider?.display_name || '').toLowerCase().includes(q);
      return matchTitle || matchDesc || matchCategory || matchProvider;
    });
  }
  return results;
};

export const fetchServiceDetail = async (id) => {
  try {
    const res = await fetch(`/api/v1/services/${id}`);
    if (res.ok) {
      const json = await res.json();
      if (json.success && json.data) {
        return json.data;
      }
    }
  } catch (e) {
  }

  const service = mockServices.find((s) => s.id === Number(id));
  if (!service) {
    throw new Error('Layanan tidak ditemukan.');
  }
  return service;
};

export const fetchProviderDetail = async (id) => {
  try {
    const res = await fetch(`/api/v1/providers/${id}`);
    if (res.ok) {
      const json = await res.json();
      if (json.success && json.data) {
        return json.data;
      }
    }
  } catch (e) {
  }

  const serviceWithProvider = mockServices.find((s) => s.provider && s.provider.id === Number(id));
  if (!serviceWithProvider) {
    throw new Error('Penyedia tidak ditemukan.');
  }

  const providerServices = mockServices.filter((s) => s.provider && s.provider.id === Number(id));

  return {
    ...serviceWithProvider.provider,
    services: providerServices,
    coverage_districts: serviceWithProvider.coverage_districts,
    service_radius_km: serviceWithProvider.service_radius_km,
  };
};
