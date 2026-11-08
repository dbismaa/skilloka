import { mockAreas, mockCategories, mockServices } from './mockData';

export const fetchAreas = async () => {
  await new Promise((resolve) => setTimeout(resolve, 80));
  return mockAreas;
};

export const fetchCategories = async () => {
  await new Promise((resolve) => setTimeout(resolve, 80));
  return mockCategories;
};

export const fetchServices = async ({ keyword = '', category_id = '', area_id = '', service_mode = '' } = {}) => {
  await new Promise((resolve) => setTimeout(resolve, 150));

  let results = [...mockServices];

  if (category_id) {
    results = results.filter((s) => s.category_id === Number(category_id));
  }

  if (service_mode) {
    results = results.filter((s) => s.service_mode === service_mode);
  }

  if (area_id) {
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
      const matchCategory = s.category_name.toLowerCase().includes(q);
      const matchProvider = s.provider.display_name.toLowerCase().includes(q);
      return matchTitle || matchDesc || matchCategory || matchProvider;
    });
  }

  return results;
};

export const fetchServiceDetail = async (id) => {
  await new Promise((resolve) => setTimeout(resolve, 100));
  const service = mockServices.find((s) => s.id === Number(id));
  if (!service) {
    throw new Error('Layanan tidak ditemukan.');
  }
  return service;
};

export const fetchProviderDetail = async (id) => {
  await new Promise((resolve) => setTimeout(resolve, 100));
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
