'use client';
import { useEffect, useState, useCallback } from 'react';
import {
  getCategories,
  getMainCategories,
  updateMainCategoryIcon,
  updateMainCategoryOrder,
  reorderMainCategories,
  createCategory,
  deleteCategory,
  updateCategory,
  getStores,
  getSettings,
  updateSettings,
} from '@/services/api';
import Toast from '@/components/Toast';
import FontAwesomePickerModal from '@/components/FontAwesomePickerModal';

interface Category {
  _id: string;
  name: string;
  icon: string;
  image: string;
  images: string[];
  sortOrder: number;
  showOnApp: boolean;
  mainCategory?: string;
  mainCategoryIcon?: string;
  store?: {
    _id: string;
    name: string;
  } | string;
}

const PRESET_MAIN_CATEGORIES = [
  { name: 'Grocery & Kitchen', icon: 'basket-shopping' },
  { name: 'Snacks & Drinks', icon: 'cookie-bite' },
  { name: 'Beauty & Personal Care', icon: 'spray-can-sparkles' },
  { name: 'Electronics', icon: 'headphones' },
  { name: 'Gifting & Lifestyle', icon: 'gift' },
];

const FONTAWESOME_PRESETS: Record<string, { name: string; label: string }[]> = {
  'Grocery & Kitchen': [
    { name: 'basket-shopping', label: 'Basket' },
    { name: 'cart-shopping', label: 'Cart' },
    { name: 'carrot', label: 'Carrot' },
    { name: 'apple-whole', label: 'Apple' },
    { name: 'wheat-awn', label: 'Grains' },
    { name: 'utensils', label: 'Kitchen' },
    { name: 'bowl-food', label: 'Food' },
    { name: 'bread-slice', label: 'Bread' },
  ],
  'Snacks & Drinks': [
    { name: 'cookie-bite', label: 'Cookie' },
    { name: 'pizza-slice', label: 'Pizza' },
    { name: 'mug-hot', label: 'Coffee' },
    { name: 'wine-glass', label: 'Drinks' },
    { name: 'burger', label: 'Burger' },
    { name: 'ice-cream', label: 'Ice Cream' },
    { name: 'martini-glass-citrus', label: 'Juice' },
    { name: 'bowl-rice', label: 'Snacks' },
  ],
  'Beauty & Personal Care': [
    { name: 'spray-can-sparkles', label: 'Beauty' },
    { name: 'spa', label: 'Spa' },
    { name: 'wand-magic-sparkles', label: 'Groom' },
    { name: 'heart-pulse', label: 'Care' },
    { name: 'pump-soap', label: 'Soap' },
    { name: 'hand-sparkles', label: 'Hygiene' },
    { name: 'gem', label: 'Jewels' },
    { name: 'eye', label: 'Eyes' },
  ],
  'Electronics': [
    { name: 'headphones', label: 'Headphones' },
    { name: 'mobile-screen-button', label: 'Mobile' },
    { name: 'laptop', label: 'Laptop' },
    { name: 'plug', label: 'Cables' },
    { name: 'camera', label: 'Camera' },
    { name: 'battery-full', label: 'Battery' },
    { name: 'tv', label: 'TV' },
    { name: 'gamepad', label: 'Gaming' },
  ],
  'Gifting & Lifestyle': [
    { name: 'gift', label: 'Gift' },
    { name: 'gifts', label: 'Presents' },
    { name: 'shirt', label: 'Fashion' },
    { name: 'award', label: 'Award' },
    { name: 'crown', label: 'Crown' },
    { name: 'star', label: 'Star' },
    { name: 'ribbon', label: 'Ribbon' },
    { name: 'box-open', label: 'Box' },
  ],
};

const QUICK_EMOJIS: Record<string, string[]> = {
  'Grocery & Kitchen': ['🥦', '🥬', '🍎', '🥕', '🛒', '🍞', '🥩', '🥑'],
  'Snacks & Drinks': ['🍿', '🥤', '🍪', '🍫', '🍩', '🍕', '☕', '🧃'],
  'Beauty & Personal Care': ['💄', '🧴', '💅', '✨', '🧼', '💇', '🧖', '🌸'],
  'Electronics': ['🎧', '📱', '💻', '🔌', '🔋', '📷', '⌚', '📺'],
  'Gifting & Lifestyle': ['🎁', '🎀', '🧸', '💐', '🎈', '💍', '📚', '🎒'],
};

function renderAdminIcon(iconStr?: string, size = 18, color?: string) {
  if (!iconStr) return <i className="fa-solid fa-basket-shopping" style={{ fontSize: size, color }} />;
  const str = iconStr.trim();
  const isFontAwesomeName = /^[a-zA-Z0-9\-_:]+$/.test(str);
  if (isFontAwesomeName) {
    const clean = str.replace(/^(fa:|fa6:|fa-solid fa-|fas fa-)/, '').trim();
    return <i className={`fa-solid fa-${clean}`} style={{ fontSize: size, color }} />;
  }
  return <span style={{ fontSize: size }}>{str}</span>;
}

interface Store {
  _id: string;
  name: string;
}

export default function CategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [mainTabs, setMainTabs] = useState<{ name: string; icon: string; count: number; sortOrder?: number }[]>([]);
  const [tabIconEdits, setTabIconEdits] = useState<Record<string, string>>({});
  const [savingTab, setSavingTab] = useState<string | null>(null);
  const [tabSortOrders, setTabSortOrders] = useState<Record<string, number>>({});
  const [tabOrderInputs, setTabOrderInputs] = useState<Record<string, string>>({});
  const [savingOrderTab, setSavingOrderTab] = useState<string | null>(null);
  const [savingAllOrders, setSavingAllOrders] = useState(false);
  const [reorderModalOpen, setReorderModalOpen] = useState(false);
  const [reorderList, setReorderList] = useState<{ name: string; icon: string; count: number; sortOrder: number }[]>([]);
  const [savingReorder, setSavingReorder] = useState(false);
  const [stores, setStores] = useState<Store[]>([]);
  const [user, setUser] = useState<any>(null);
  const [selectedStoreId, setSelectedStoreId] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [selectedMainCategoryFilter, setSelectedMainCategoryFilter] = useState('');
  const [iconPickerTarget, setIconPickerTarget] = useState<{
    type: 'tab' | 'formCategory' | 'formMain' | 'addModal' | 'renameModal';
    tabName?: string;
  } | null>(null);

  const [deletedMainCategories, setDeletedMainCategories] = useState<string[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('deleted_main_categories');
        return stored ? JSON.parse(stored) : [];
      } catch {
        return [];
      }
    }
    return [];
  });

  const [deleteModal, setDeleteModal] = useState<{
    isOpen: boolean;
    tabName: string;
    count: number;
    action: 'reassign' | 'deleteCats';
    reassignTarget: string;
  } | null>(null);
  const [deletingTab, setDeletingTab] = useState(false);

  const [addModal, setAddModal] = useState<{
    isOpen: boolean;
    name: string;
    icon: string;
  } | null>(null);
  const [addingTab, setAddingTab] = useState(false);

  const [renameModal, setRenameModal] = useState<{
    oldName: string;
    newName: string;
    icon: string;
  } | null>(null);
  const [renamingTab, setRenamingTab] = useState(false);

  const handleIconSelected = (iconName: string) => {
    if (!iconPickerTarget) return;
    if (iconPickerTarget.type === 'tab' && iconPickerTarget.tabName) {
      setTabIconEdits((prev) => ({ ...prev, [iconPickerTarget.tabName!]: iconName }));
    } else if (iconPickerTarget.type === 'formMain') {
      setForm((prev) => ({ ...prev, mainCategoryIcon: iconName }));
    } else if (iconPickerTarget.type === 'formCategory') {
      setForm((prev) => ({ ...prev, icon: iconName }));
    } else if (iconPickerTarget.type === 'addModal') {
      setAddModal((prev) => (prev ? { ...prev, icon: iconName } : null));
    } else if (iconPickerTarget.type === 'renameModal') {
      setRenameModal((prev) => (prev ? { ...prev, icon: iconName } : null));
    }
    setIconPickerTarget(null);
  };
  const [form, setForm] = useState<{
    name: string;
    icon: string;
    image: string;
    images: string[];
    sortOrder: number;
    showOnApp: boolean;
    mainCategory: string;
    mainCategoryIcon: string;
    store: string;
  }>({ name: '', icon: '🏷️', image: '', images: [''], sortOrder: 0, showOnApp: true, mainCategory: 'Grocery & Kitchen', mainCategoryIcon: '🥦', store: '' });
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const load = useCallback((storeFilterId: string = '') => {
    setLoading(true);
    const params = storeFilterId ? { store: storeFilterId } : undefined;
    Promise.all([
      getCategories(params),
      getMainCategories(params).catch(() => ({ data: [] })),
      getSettings(params).catch(() => null),
    ])
      .then(([catRes, mainRes, settingsRes]) => {
        const catList: Category[] = catRes.data || [];
        setCategories(catList);

        // Retrieve deleted main categories from settings/localStorage
        const serverDeleted: string[] = settingsRes?.data?.deletedMainCategories || [];
        const localDeleted = (() => {
          if (typeof window !== 'undefined') {
            try {
              const stored = localStorage.getItem('deleted_main_categories');
              return stored ? JSON.parse(stored) : [];
            } catch {
              return [];
            }
          }
          return [];
        })();
        const activeDeleted = Array.from(new Set([...serverDeleted, ...localDeleted]));
        setDeletedMainCategories(activeDeleted);

        // Compute tab map directly from categories for 100% accuracy, excluding deleted ones
        const tabMap = new Map<string, { icon: string; count: number }>();
        PRESET_MAIN_CATEGORIES.forEach((p) => {
          if (!activeDeleted.includes(p.name)) {
            tabMap.set(p.name, { icon: p.icon, count: 0 });
          }
        });

        // Include custom main category tabs created by admin
        const customMains: { name: string; icon: string }[] = (() => {
          if (typeof window !== 'undefined') {
            try {
              const stored = localStorage.getItem('custom_main_categories');
              return stored ? JSON.parse(stored) : [];
            } catch {
              return [];
            }
          }
          return [];
        })();
        customMains.forEach((cm) => {
          if (!activeDeleted.includes(cm.name) && !tabMap.has(cm.name)) {
            tabMap.set(cm.name, { icon: cm.icon || 'basket-shopping', count: 0 });
          }
        });

        catList.forEach((c: Category) => {
          const main = (c.mainCategory || 'Grocery & Kitchen').trim();
          if (activeDeleted.includes(main)) return; // Don't show deleted tabs
          const existing = tabMap.get(main);
          if (existing) {
            existing.count += 1;
            if (c.mainCategoryIcon) existing.icon = c.mainCategoryIcon;
          } else {
            tabMap.set(main, {
              icon: c.mainCategoryIcon || 'basket-shopping',
              count: 1,
            });
          }
        });

        // Retrieve sort order map from getMainCategories and categories
        const orderMap: Record<string, number> = {};
        (mainRes?.data || []).forEach((t: any, idx: number) => {
          if (t.name) {
            orderMap[t.name] = t.sortOrder ?? idx + 1;
          }
        });
        catList.forEach((c: any) => {
          const main = (c.mainCategory || '').trim();
          if (main && c.mainCategorySortOrder !== undefined && c.mainCategorySortOrder !== 0 && !orderMap[main]) {
            orderMap[main] = c.mainCategorySortOrder;
          }
        });
        if (typeof window !== 'undefined') {
          try {
            const storedOrders = localStorage.getItem('main_categories_sort_orders');
            if (storedOrders) {
              const parsed = JSON.parse(storedOrders);
              Object.assign(orderMap, parsed);
            }
          } catch {}
        }
        setTabSortOrders((prev) => ({ ...orderMap, ...prev }));

        const computedTabs: { name: string; icon: string; count: number; sortOrder?: number }[] = [];
        tabMap.forEach((val, name) => {
          computedTabs.push({ name, icon: val.icon, count: val.count, sortOrder: orderMap[name] ?? 99 });
        });
        setMainTabs(computedTabs);

        const initialEdits: Record<string, string> = {};
        const initialOrderInputs: Record<string, string> = {};
        computedTabs.forEach((tab, idx) => {
          initialEdits[tab.name] = tab.icon;
          initialOrderInputs[tab.name] = String(orderMap[tab.name] ?? tab.sortOrder ?? idx + 1);
        });
        setTabIconEdits((prev) => ({ ...initialEdits, ...prev }));
        setTabOrderInputs((prev) => ({ ...initialOrderInputs, ...prev }));
      })
      .catch((err) => {
        console.error(err);
        setToast({ message: 'Failed to load categories', type: 'error' });
      })
      .finally(() => setLoading(false));
  }, []);

  // 1. Resolve Auth user & stores
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('auth_user');
      if (stored) {
        try {
          const parsed = JSON.parse(stored);
          setUser(parsed);
          if (parsed.role === 'store_admin') {
            const storeId = parsed.store?._id || parsed.store;
            setSelectedStoreId(storeId || '');
            setForm((prev) => ({ ...prev, store: storeId || '' }));
          } else if (parsed.role === 'superadmin') {
            getStores().then((res) => {
              const storeList = res.data || [];
              setStores(storeList);
              const savedStore = localStorage.getItem('admin_selected_store');
              const defaultStore = (savedStore && storeList.some((s: any) => s._id === savedStore))
                ? savedStore
                : (storeList[0]?._id || '');
              setSelectedStoreId(defaultStore);
              setForm((prev) => ({ ...prev, store: defaultStore }));
              if (defaultStore && typeof window !== 'undefined') {
                localStorage.setItem('admin_selected_store', defaultStore);
              }
            }).catch(console.error);
          }
        } catch (e) {
          console.error(e);
        }
      }
    }
  }, []);

  // 2. Fetch categories on change of selectedStoreId
  useEffect(() => {
    load(selectedStoreId);
  }, [selectedStoreId, load]);

  const handleToggleShowOnApp = async (id: string, currentStatus: boolean) => {
    try {
      await updateCategory(id, { showOnApp: !currentStatus });
      setToast({ message: '✅ Category visibility updated!', type: 'success' });
      load(selectedStoreId);
    } catch (err: any) {
      console.error(err);
      setToast({ message: 'Failed to update category visibility', type: 'error' });
    }
  };

  const resetForm = () => {
    const defaultStore = user?.role === 'store_admin' ? (user.store?._id || user.store) : '';
    setForm({ name: '', icon: '🏷️', image: '', images: [''], sortOrder: 0, showOnApp: true, mainCategory: 'Grocery & Kitchen', mainCategoryIcon: '🥦', store: defaultStore || '' });
    setEditingCategoryId(null);
  };

  const handleStartEdit = (category: Category) => {
    setEditingCategoryId(category._id);
    const imagesList = category.images && category.images.length > 0 ? category.images : (category.image ? [category.image] : ['']);
    const categoryStoreId = typeof category.store === 'object' ? category.store?._id : category.store;
    setForm({
      name: category.name,
      icon: category.icon || '🏷️',
      image: category.image || '',
      images: imagesList,
      sortOrder: category.sortOrder || 0,
      showOnApp: category.showOnApp,
      mainCategory: category.mainCategory || 'Grocery & Kitchen',
      mainCategoryIcon: category.mainCategoryIcon || '🥦',
      store: categoryStoreId || '',
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setToast({ message: 'Category name is required', type: 'error' });
      return;
    }
    const filteredImages = form.images.filter((img) => img.trim() !== '');
    setSaving(true);
    try {
      const payload: any = {
        name: form.name.trim(),
        icon: form.icon,
        image: filteredImages[0] || '',
        images: filteredImages,
        sortOrder: Number(form.sortOrder),
        showOnApp: form.showOnApp,
        mainCategory: form.mainCategory.trim() || 'Grocery & Kitchen',
        mainCategoryIcon: form.mainCategoryIcon.trim() || '🥦',
        store: form.store || undefined,
      };
      if (editingCategoryId) {
        await updateCategory(editingCategoryId, payload);
        setToast({ message: '✅ Category updated successfully!', type: 'success' });
      } else {
        await createCategory(payload);
        setToast({ message: '✅ Category added successfully!', type: 'success' });
      }
      resetForm();
      load(selectedStoreId);
    } catch (err: any) {
      const errMsg = err?.response?.data?.message || (editingCategoryId ? 'Failed to update category' : 'Failed to create category');
      setToast({ message: errMsg, type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to delete category "${name}"?`)) return;
    try {
      await deleteCategory(id);
      setToast({ message: `✅ Deleted category "${name}"`, type: 'success' });
      load(selectedStoreId);
    } catch {
      setToast({ message: 'Failed to delete category', type: 'error' });
    }
  };

  const handleSaveMainTabIcon = async (tabName: string) => {
    const newIcon = (tabIconEdits[tabName] || '').trim();
    if (!newIcon) {
      setToast({ message: 'Please enter an icon / emoji', type: 'error' });
      return;
    }
    setSavingTab(tabName);
    try {
      let count = 0;
      try {
        const res = await updateMainCategoryIcon({
          mainCategory: tabName,
          icon: newIcon,
          store: selectedStoreId || undefined,
        });
        count = res.data?.modifiedCount ?? 0;
      } catch (patchErr) {
        // Fallback when backend bulk route has not been restarted yet:
        // Update all categories matching this mainCategory via individual PATCH /categories/:id
        console.warn('updateMainCategoryIcon route not loaded in running backend, applying fallback via updateCategory:', patchErr);

        let listToUpdate = categories.filter(
          (c) => (c.mainCategory || 'Grocery & Kitchen').trim().toLowerCase() === tabName.trim().toLowerCase()
        );

        if (listToUpdate.length === 0) {
          try {
            const allRes = await getCategories();
            listToUpdate = (allRes.data || []).filter(
              (c: Category) => (c.mainCategory || 'Grocery & Kitchen').trim().toLowerCase() === tabName.trim().toLowerCase()
            );
          } catch (e) {
            console.error('Failed to fetch full category list in fallback:', e);
          }
        }

        if (listToUpdate.length > 0) {
          await Promise.all(
            listToUpdate.map((c) =>
              updateCategory(c._id, { mainCategoryIcon: newIcon })
            )
          );
          count = listToUpdate.length;
        } else {
          // Keep preference cached locally if 0 categories exist yet
          try {
            const stored = localStorage.getItem('tab_icons_custom');
            const customIcons = stored ? JSON.parse(stored) : {};
            customIcons[tabName] = newIcon;
            localStorage.setItem('tab_icons_custom', JSON.stringify(customIcons));
          } catch {}
        }
      }

      // Update in-memory state immediately so UI updates without delay
      setMainTabs((prev) =>
        prev.map((t) => (t.name === tabName ? { ...t, icon: newIcon } : t))
      );
      setTabIconEdits((prev) => ({ ...prev, [tabName]: newIcon }));

      // Also update custom_main_categories if this was a custom tab
      if (typeof window !== 'undefined') {
        try {
          const stored = localStorage.getItem('custom_main_categories');
          const customList: { name: string; icon: string }[] = stored ? JSON.parse(stored) : [];
          const updatedCustom = customList.map((c) =>
            c.name.toLowerCase() === tabName.toLowerCase() ? { ...c, icon: newIcon } : c
          );
          localStorage.setItem('custom_main_categories', JSON.stringify(updatedCustom));
        } catch {}
      }

      setToast({
        message: `✅ Icon updated for "${tabName}" to "${newIcon}"! (${count} categories synced)`,
        type: 'success',
      });
      load(selectedStoreId);
    } catch (err: any) {
      console.error(err);
      const msg = err?.response?.data?.message || err?.message || 'Failed to update main category icon';
      setToast({ message: `❌ ${msg}`, type: 'error' });
    } finally {
      setSavingTab(null);
    }
  };

  const displayMainTabs = (
    mainTabs.length > 0 ? mainTabs : PRESET_MAIN_CATEGORIES.map((p, idx) => ({ ...p, count: 0, sortOrder: idx + 1 }))
  )
    .filter((t) => !deletedMainCategories.includes(t.name))
    .sort((a, b) => {
      const orderA = tabSortOrders[a.name] ?? a.sortOrder ?? 999;
      const orderB = tabSortOrders[b.name] ?? b.sortOrder ?? 999;
      if (orderA !== orderB) return orderA - orderB;
      return a.name.localeCompare(b.name);
    });
  const dynamicPresets = displayMainTabs;

  const handleSaveMainTabOrder = async (tabName: string, newOrder: number) => {
    setSavingOrderTab(tabName);
    try {
      // 1. Update all category documents under this mainCategory so their sortOrder starts at newOrder * 100
      let matchingCategories = categories.filter(
        (c) => (c.mainCategory || 'Grocery & Kitchen').trim().toLowerCase() === tabName.trim().toLowerCase()
      );

      if (matchingCategories.length === 0) {
        try {
          const allRes = await getCategories(selectedStoreId ? { store: selectedStoreId } : undefined);
          matchingCategories = (allRes.data || []).filter(
            (c: Category) => (c.mainCategory || 'Grocery & Kitchen').trim().toLowerCase() === tabName.trim().toLowerCase()
          );
        } catch (e) {
          console.error('Failed to fetch categories list in fallback:', e);
        }
      }

      // Sort matching categories consistently
      const sortedMatching = [...matchingCategories].sort((a, b) => {
        const soA = a.sortOrder ?? 0;
        const soB = b.sortOrder ?? 0;
        if (soA !== soB) return (soA % 100) - (soB % 100);
        return a.name.localeCompare(b.name);
      });

      if (sortedMatching.length > 0) {
        await Promise.all(
          sortedMatching.map((c, subIdx) =>
            updateCategory(c._id, {
              sortOrder: newOrder * 100 + (subIdx + 1),
              mainCategorySortOrder: newOrder,
            } as any).catch((err) => {
              console.warn(`Failed to update category ${c.name} sortOrder:`, err);
            })
          )
        );
      }

      // 2. Call backend main category order endpoint inside try/catch so missing route never blocks saving
      try {
        await updateMainCategoryOrder({
          mainCategory: tabName,
          sortOrder: newOrder,
          store: selectedStoreId || undefined,
        });
      } catch (patchErr) {
        console.warn('updateMainCategoryOrder endpoint not available yet, categories updated directly via updateCategory:', patchErr);
      }

      // 3. Update in-memory state and localStorage
      const updated = { ...tabSortOrders, [tabName]: newOrder };
      setTabSortOrders(updated);
      setTabOrderInputs((prev) => ({ ...prev, [tabName]: String(newOrder) }));
      if (typeof window !== 'undefined') {
        localStorage.setItem('main_categories_sort_orders', JSON.stringify(updated));
      }

      setToast({
        message: `✅ Sort order for "${tabName}" updated to Rank #${newOrder}! (${sortedMatching.length} categories synced)`,
        type: 'success',
      });
      load(selectedStoreId);
    } catch (err: any) {
      console.error(err);
      const msg = err?.response?.data?.message || err?.message || 'Failed to update sort order';
      setToast({ message: `❌ ${msg}`, type: 'error' });
    } finally {
      setSavingOrderTab(null);
    }
  };

  const handleSaveAllOrders = async () => {
    setSavingAllOrders(true);
    try {
      const ordersToSave: { name: string; sortOrder: number }[] = [];
      const updatedOrdersMap: Record<string, number> = { ...tabSortOrders };
      const updatedInputsMap: Record<string, string> = { ...tabOrderInputs };

      displayMainTabs.forEach((tab, idx) => {
        const raw = tabOrderInputs[tab.name] ?? String(tabSortOrders[tab.name] ?? tab.sortOrder ?? idx + 1);
        const parsed = parseInt(raw, 10);
        const finalOrder = !isNaN(parsed) && parsed > 0 ? parsed : idx + 1;
        ordersToSave.push({ name: tab.name, sortOrder: finalOrder });
        updatedOrdersMap[tab.name] = finalOrder;
        updatedInputsMap[tab.name] = String(finalOrder);
      });

      // Update all categories in database
      const updatePromises: Promise<any>[] = [];
      ordersToSave.forEach(({ name: tabName, sortOrder: newOrder }) => {
        const matching = categories.filter(
          (c) => (c.mainCategory || 'Grocery & Kitchen').trim().toLowerCase() === tabName.trim().toLowerCase()
        );
        const sortedMatching = [...matching].sort((a, b) => {
          const soA = a.sortOrder ?? 0;
          const soB = b.sortOrder ?? 0;
          if (soA !== soB) return (soA % 100) - (soB % 100);
          return a.name.localeCompare(b.name);
        });
        sortedMatching.forEach((c, subIdx) => {
          updatePromises.push(
            updateCategory(c._id, {
              sortOrder: newOrder * 100 + (subIdx + 1),
              mainCategorySortOrder: newOrder,
            } as any).catch((err) => console.warn(`Failed to update category ${c.name}:`, err))
          );
        });
      });

      await Promise.all(updatePromises);

      // Try backend reorder route inside try/catch
      try {
        await reorderMainCategories({
          orders: ordersToSave,
          store: selectedStoreId || undefined,
        });
      } catch (routeErr) {
        console.warn('reorderMainCategories endpoint not available yet:', routeErr);
      }

      setTabSortOrders(updatedOrdersMap);
      setTabOrderInputs(updatedInputsMap);
      if (typeof window !== 'undefined') {
        localStorage.setItem('main_categories_sort_orders', JSON.stringify(updatedOrdersMap));
      }

      setToast({
        message: `✅ All main category orders saved successfully! (${ordersToSave.length} main categories saved)`,
        type: 'success',
      });
      load(selectedStoreId);
    } catch (err: any) {
      console.error(err);
      setToast({ message: 'Failed to save all orders', type: 'error' });
    } finally {
      setSavingAllOrders(false);
    }
  };

  const handleMoveTab = async (tabName: string, direction: 'up' | 'down') => {
    const currentIndex = displayMainTabs.findIndex((t) => t.name === tabName);
    if (currentIndex === -1) return;
    const targetIndex = direction === 'up' ? currentIndex - 1 : currentIndex + 1;
    if (targetIndex < 0 || targetIndex >= displayMainTabs.length) return;

    const currentTab = displayMainTabs[currentIndex];
    const targetTab = displayMainTabs[targetIndex];

    const newTabsOrder = [...displayMainTabs];
    newTabsOrder[currentIndex] = targetTab;
    newTabsOrder[targetIndex] = currentTab;

    const orderPayload = newTabsOrder.map((t, idx) => ({
      name: t.name,
      sortOrder: idx + 1,
    }));

    setSavingOrderTab(tabName);
    try {
      const updatePromises: Promise<any>[] = [];
      orderPayload.forEach(({ name: tName, sortOrder: newOrder }) => {
        const matching = categories.filter(
          (c) => (c.mainCategory || 'Grocery & Kitchen').trim().toLowerCase() === tName.trim().toLowerCase()
        );
        const sortedMatching = [...matching].sort((a, b) => {
          const soA = a.sortOrder ?? 0;
          const soB = b.sortOrder ?? 0;
          if (soA !== soB) return (soA % 100) - (soB % 100);
          return a.name.localeCompare(b.name);
        });
        sortedMatching.forEach((c, subIdx) => {
          updatePromises.push(
            updateCategory(c._id, {
              sortOrder: newOrder * 100 + (subIdx + 1),
              mainCategorySortOrder: newOrder,
            } as any).catch((err) => console.warn(`Failed to update ${c.name}:`, err))
          );
        });
      });
      await Promise.all(updatePromises);

      try {
        await reorderMainCategories({
          orders: orderPayload,
          store: selectedStoreId || undefined,
        });
      } catch (err) {
        console.warn('reorderMainCategories endpoint not available yet:', err);
      }

      const updatedMap: Record<string, number> = {};
      const updatedInputs: Record<string, string> = { ...tabOrderInputs };
      orderPayload.forEach((o) => {
        updatedMap[o.name] = o.sortOrder;
        updatedInputs[o.name] = String(o.sortOrder);
      });
      setTabSortOrders(updatedMap);
      setTabOrderInputs(updatedInputs);
      if (typeof window !== 'undefined') {
        localStorage.setItem('main_categories_sort_orders', JSON.stringify(updatedMap));
      }

      setToast({
        message: `✅ Moved "${currentTab.name}" ${direction === 'up' ? 'earlier' : 'later'} (Rank #${targetIndex + 1})!`,
        type: 'success',
      });
      load(selectedStoreId);
    } catch (err: any) {
      console.error(err);
      setToast({ message: 'Failed to reorder main categories', type: 'error' });
    } finally {
      setSavingOrderTab(null);
    }
  };

  const openReorderModal = () => {
    const initialList = displayMainTabs.map((t, idx) => ({
      name: t.name,
      icon: tabIconEdits[t.name] || t.icon,
      count: t.count,
      sortOrder: tabSortOrders[t.name] ?? t.sortOrder ?? idx + 1,
    }));
    setReorderList(initialList);
    setReorderModalOpen(true);
  };

  const handleModalMoveItem = (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= reorderList.length) return;
    const newList = [...reorderList];
    const temp = newList[index];
    newList[index] = newList[targetIndex];
    newList[targetIndex] = temp;
    const reindexed = newList.map((item, idx) => ({ ...item, sortOrder: idx + 1 }));
    setReorderList(reindexed);
  };

  const handleSaveModalReorder = async () => {
    setSavingReorder(true);
    try {
      const orderPayload = reorderList.map((t, idx) => ({
        name: t.name,
        sortOrder: idx + 1,
      }));

      const updatePromises: Promise<any>[] = [];
      orderPayload.forEach(({ name: tName, sortOrder: newOrder }) => {
        const matching = categories.filter(
          (c) => (c.mainCategory || 'Grocery & Kitchen').trim().toLowerCase() === tName.trim().toLowerCase()
        );
        const sortedMatching = [...matching].sort((a, b) => {
          const soA = a.sortOrder ?? 0;
          const soB = b.sortOrder ?? 0;
          if (soA !== soB) return (soA % 100) - (soB % 100);
          return a.name.localeCompare(b.name);
        });
        sortedMatching.forEach((c, subIdx) => {
          updatePromises.push(
            updateCategory(c._id, {
              sortOrder: newOrder * 100 + (subIdx + 1),
              mainCategorySortOrder: newOrder,
            } as any).catch((err) => console.warn(`Failed to update ${c.name}:`, err))
          );
        });
      });
      await Promise.all(updatePromises);

      try {
        await reorderMainCategories({
          orders: orderPayload,
          store: selectedStoreId || undefined,
        });
      } catch (err) {
        console.warn('reorderMainCategories endpoint not available yet:', err);
      }

      const updatedMap: Record<string, number> = {};
      const updatedInputs: Record<string, string> = { ...tabOrderInputs };
      orderPayload.forEach((o) => {
        updatedMap[o.name] = o.sortOrder;
        updatedInputs[o.name] = String(o.sortOrder);
      });
      setTabSortOrders(updatedMap);
      setTabOrderInputs(updatedInputs);
      if (typeof window !== 'undefined') {
        localStorage.setItem('main_categories_sort_orders', JSON.stringify(updatedMap));
      }

      setToast({ message: '✅ Main categories reordered successfully!', type: 'success' });
      setReorderModalOpen(false);
      load(selectedStoreId);
    } catch (err: any) {
      console.error(err);
      setToast({ message: 'Failed to save reordered tabs', type: 'error' });
    } finally {
      setSavingReorder(false);
    }
  };

  const openDeleteModal = (tabName: string, count: number) => {
    const otherTabs = displayMainTabs.filter((t) => t.name !== tabName);
    const defaultTarget = otherTabs[0]?.name || 'Grocery & Kitchen';
    setDeleteModal({
      isOpen: true,
      tabName,
      count,
      action: 'reassign',
      reassignTarget: defaultTarget,
    });
  };

  const handleConfirmDeleteMainCategory = async () => {
    if (!deleteModal) return;
    const { tabName, count, action, reassignTarget } = deleteModal;
    setDeletingTab(true);

    try {
      if (count > 0 && action === 'reassign') {
        if (!reassignTarget || reassignTarget === tabName) {
          setToast({ message: 'Please select a valid destination main category', type: 'error' });
          setDeletingTab(false);
          return;
        }

        const targetTab = displayMainTabs.find((t) => t.name === reassignTarget);
        const targetIcon = targetTab ? (tabIconEdits[targetTab.name] || targetTab.icon) : 'basket-shopping';

        const matching = categories.filter(
          (c) => (c.mainCategory || 'Grocery & Kitchen').trim().toLowerCase() === tabName.trim().toLowerCase()
        );

        if (matching.length > 0) {
          await Promise.all(
            matching.map((c) =>
              updateCategory(c._id, {
                mainCategory: reassignTarget,
                mainCategoryIcon: targetIcon,
              })
            )
          );
        }
      } else if (count > 0 && action === 'deleteCats') {
        const matching = categories.filter(
          (c) => (c.mainCategory || 'Grocery & Kitchen').trim().toLowerCase() === tabName.trim().toLowerCase()
        );

        if (matching.length > 0) {
          await Promise.all(matching.map((c) => deleteCategory(c._id)));
        }
      }

      // Add to deletedMainCategories
      const updatedDeleted = Array.from(new Set([...deletedMainCategories, tabName]));
      setDeletedMainCategories(updatedDeleted);
      if (typeof window !== 'undefined') {
        localStorage.setItem('deleted_main_categories', JSON.stringify(updatedDeleted));
      }

      // Persist in backend settings
      try {
        const params = selectedStoreId ? { store: selectedStoreId } : undefined;
        await updateSettings({ deletedMainCategories: updatedDeleted }, params);
      } catch (e) {
        console.warn('Could not persist deletedMainCategories to backend:', e);
      }

      // Remove from mainTabs immediately in state
      setMainTabs((prev) => prev.filter((t) => t.name !== tabName));

      // Remove from custom_main_categories in localStorage if present
      if (typeof window !== 'undefined') {
        try {
          const stored = localStorage.getItem('custom_main_categories');
          const customList: { name: string; icon: string }[] = stored ? JSON.parse(stored) : [];
          const updatedCustom = customList.filter(
            (c) => c.name.toLowerCase() !== tabName.toLowerCase()
          );
          localStorage.setItem('custom_main_categories', JSON.stringify(updatedCustom));
        } catch {}
      }

      setDeleteModal(null);
      setToast({
        message:
          count > 0 && action === 'reassign'
            ? `✅ Deleted "${tabName}" and moved ${count} categories to "${reassignTarget}"!`
            : count > 0 && action === 'deleteCats'
            ? `✅ Deleted "${tabName}" and its ${count} categories!`
            : `✅ Deleted "${tabName}"!`,
        type: 'success',
      });
      load(selectedStoreId);
    } catch (err: any) {
      console.error(err);
      setToast({ message: 'Failed to delete main category', type: 'error' });
    } finally {
      setDeletingTab(false);
    }
  };

  const handleConfirmAddMainCategory = async (name: string, icon: string) => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      setToast({ message: 'Category name is required', type: 'error' });
      return;
    }
    const trimmedIcon = icon.trim() || 'basket-shopping';
    setAddingTab(true);

    try {
      const updatedDeleted = deletedMainCategories.filter(
        (d) => d.toLowerCase() !== trimmedName.toLowerCase()
      );
      setDeletedMainCategories(updatedDeleted);
      if (typeof window !== 'undefined') {
        localStorage.setItem('deleted_main_categories', JSON.stringify(updatedDeleted));
      }

      try {
        const params = selectedStoreId ? { store: selectedStoreId } : undefined;
        await updateSettings({ deletedMainCategories: updatedDeleted }, params);
      } catch (e) {
        console.warn(e);
      }

      // Persist to custom_main_categories in localStorage
      if (typeof window !== 'undefined') {
        try {
          const stored = localStorage.getItem('custom_main_categories');
          const customList: { name: string; icon: string }[] = stored ? JSON.parse(stored) : [];
          const updatedCustom = [
            ...customList.filter((c) => c.name.toLowerCase() !== trimmedName.toLowerCase()),
            { name: trimmedName, icon: trimmedIcon },
          ];
          localStorage.setItem('custom_main_categories', JSON.stringify(updatedCustom));
        } catch (e) {
          console.warn('Failed to save custom main category to localStorage:', e);
        }
      }

      setMainTabs((prev) => {
        const exists = prev.some((t) => t.name.toLowerCase() === trimmedName.toLowerCase());
        if (exists) {
          return prev.map((t) =>
            t.name.toLowerCase() === trimmedName.toLowerCase() ? { ...t, icon: trimmedIcon } : t
          );
        }
        return [...prev, { name: trimmedName, icon: trimmedIcon, count: 0 }];
      });
      setTabIconEdits((prev) => ({ ...prev, [trimmedName]: trimmedIcon }));

      // Auto-select the newly added main category in the Add Category form
      setForm((prev) => ({
        ...prev,
        mainCategory: trimmedName,
        mainCategoryIcon: trimmedIcon,
      }));

      setAddModal(null);
      setToast({ message: `✅ Added main category tab "${trimmedName}"!`, type: 'success' });
      load(selectedStoreId);
    } catch (err: any) {
      console.error(err);
      setToast({ message: 'Failed to add main category', type: 'error' });
    } finally {
      setAddingTab(false);
    }
  };

  const handleConfirmRenameMainCategory = async () => {
    if (!renameModal) return;
    const oldName = renameModal.oldName.trim();
    const newName = renameModal.newName.trim();
    const newIcon = (renameModal.icon || tabIconEdits[oldName] || 'basket-shopping').trim();

    if (!newName) {
      setToast({ message: 'Main category name cannot be empty', type: 'error' });
      return;
    }

    if (oldName.toLowerCase() === newName.toLowerCase() && (tabIconEdits[oldName] || '') === newIcon) {
      setRenameModal(null);
      return;
    }

    setRenamingTab(true);
    try {
      // Find matching categories in current state view
      let matching = categories.filter(
        (c) => (c.mainCategory || 'Grocery & Kitchen').trim().toLowerCase() === oldName.toLowerCase()
      );

      // Fetch full category list to ensure all matching categories across all stores are updated
      try {
        const allRes = await getCategories();
        const allMatching = (allRes.data || []).filter(
          (c: Category) => (c.mainCategory || 'Grocery & Kitchen').trim().toLowerCase() === oldName.toLowerCase()
        );
        if (allMatching.length > matching.length) {
          matching = allMatching;
        }
      } catch (fetchErr) {
        console.warn('Could not fetch all categories for rename:', fetchErr);
      }

      if (matching.length > 0) {
        await Promise.all(
          matching.map((c) =>
            updateCategory(c._id, {
              mainCategory: newName,
              mainCategoryIcon: newIcon,
            })
          )
        );
      }

      // Also try updateMainCategoryIcon if available for bulk icon sync
      try {
        await updateMainCategoryIcon({
          mainCategory: newName,
          icon: newIcon,
          store: selectedStoreId || undefined,
        });
      } catch {}

      // Update custom_main_categories in localStorage
      if (typeof window !== 'undefined') {
        try {
          const stored = localStorage.getItem('custom_main_categories');
          const customList: { name: string; icon: string }[] = stored ? JSON.parse(stored) : [];
          const updatedCustom = customList.map((c) =>
            c.name.toLowerCase() === oldName.toLowerCase()
              ? { name: newName, icon: newIcon }
              : c
          );
          if (!customList.some((c) => c.name.toLowerCase() === newName.toLowerCase())) {
            updatedCustom.push({ name: newName, icon: newIcon });
          }
          localStorage.setItem('custom_main_categories', JSON.stringify(updatedCustom));
        } catch (e) {
          console.warn('Failed to update custom_main_categories:', e);
        }

        // If oldName was in PRESET_MAIN_CATEGORIES, mark oldName as deleted so the old preset doesn't reappear as duplicate
        const isPreset = PRESET_MAIN_CATEGORIES.some((p) => p.name.toLowerCase() === oldName.toLowerCase());
        if (isPreset) {
          const updatedDeleted = Array.from(new Set([...deletedMainCategories, oldName]));
          setDeletedMainCategories(updatedDeleted);
          localStorage.setItem('deleted_main_categories', JSON.stringify(updatedDeleted));
          try {
            const params = selectedStoreId ? { store: selectedStoreId } : undefined;
            await updateSettings({ deletedMainCategories: updatedDeleted }, params);
          } catch (e) {
            console.warn('Could not persist deletedMainCategories to backend:', e);
          }
        }
      }

      // Update in-memory state immediately
      setMainTabs((prev) => {
        const hasNew = prev.some((t) => t.name.toLowerCase() === newName.toLowerCase());
        if (hasNew) {
          return prev
            .filter((t) => t.name.toLowerCase() !== oldName.toLowerCase())
            .map((t) =>
              t.name.toLowerCase() === newName.toLowerCase()
                ? { ...t, icon: newIcon, count: t.count + matching.length }
                : t
            );
        }
        return prev.map((t) =>
          t.name.toLowerCase() === oldName.toLowerCase()
            ? { ...t, name: newName, icon: newIcon }
            : t
        );
      });

      setTabIconEdits((prev) => {
        const next = { ...prev };
        delete next[oldName];
        next[newName] = newIcon;
        return next;
      });

      // Update form if it was pointing to oldName
      setForm((prev) =>
        prev.mainCategory.toLowerCase() === oldName.toLowerCase()
          ? { ...prev, mainCategory: newName, mainCategoryIcon: newIcon }
          : prev
      );

      // Update filter if oldName was selected
      if (selectedMainCategoryFilter.toLowerCase() === oldName.toLowerCase()) {
        setSelectedMainCategoryFilter(newName);
      }

      setRenameModal(null);
      setToast({
        message: `✅ Renamed "${oldName}" to "${newName}" (${matching.length} categories updated)!`,
        type: 'success',
      });
      load(selectedStoreId);
    } catch (err: any) {
      console.error(err);
      setToast({ message: 'Failed to rename main category', type: 'error' });
    } finally {
      setRenamingTab(false);
    }
  };

  return (
    <>
      <div className="topbar">
        <div className="topbar-title">🏷️ Categories & App Top Tabs</div>
      </div>

      <div className="page-content" style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
        {/* Main Category Tabs Management Card */}
        <div className="card" style={{ border: '1px solid var(--accent)', background: 'linear-gradient(180deg, rgba(168, 85, 247, 0.08) 0%, var(--bg-card) 100%)' }}>
          <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <div>
              <div className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 16 }}>
                <span>📱 App Top Navigation Tabs & Icons</span>
                <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: 12, background: 'var(--accent)', color: '#fff', fontWeight: 600 }}>
                  Live App Tabs
                </span>
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>
                These tabs appear at the top of the mobile app home screen. Click a quick emoji or type any icon and click <strong>Save</strong> to update that tab across the entire app.
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleSaveAllOrders}
                disabled={savingAllOrders}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: 12,
                  padding: '7px 14px',
                  background: 'rgba(34, 197, 94, 0.15)',
                  border: '1px solid rgba(34, 197, 94, 0.4)',
                  color: '#22c55e',
                  fontWeight: 600,
                }}
                title="Save all numeric sort orders for main categories"
              >
                <i className="fa-solid fa-floppy-disk" />
                <span>{savingAllOrders ? 'Saving...' : '💾 Save All Orders'}</span>
              </button>

              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={openReorderModal}
                style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, padding: '7px 14px' }}
                title="Open visual drag/move tab reorder modal"
              >
                <i className="fa-solid fa-arrow-down-1-9" />
                <span>↕️ Reorder All Tabs</span>
              </button>

              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => setAddModal({ isOpen: true, name: '', icon: 'basket-shopping' })}
                style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, padding: '7px 14px' }}
              >
                <i className="fa-solid fa-plus" />
                <span>Add Main Category Tab</span>
              </button>
            </div>
          </div>
          <div className="card-body" style={{ paddingTop: 16 }}>
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
              gap: 16
            }}>
              {displayMainTabs.map((tab, index) => {
                const currentEdit = tabIconEdits[tab.name] ?? tab.icon;
                const quickEmojis = QUICK_EMOJIS[tab.name] || ['🥦', '🍿', '💄', '🎧', '🎁'];
                const isSaving = savingTab === tab.name;
                const currentRank = tabSortOrders[tab.name] ?? tab.sortOrder ?? index + 1;

                return (
                  <div
                    key={tab.name}
                    style={{
                      background: 'var(--bg-secondary)',
                      border: '1px solid var(--border)',
                      borderRadius: 10,
                      padding: 14,
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      gap: 12,
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span style={{
                            fontSize: 11,
                            padding: '2px 7px',
                            borderRadius: 6,
                            background: 'rgba(168, 85, 247, 0.2)',
                            color: 'var(--accent)',
                            fontWeight: 700,
                          }} title="Display Order Rank in App">
                            #{currentRank}
                          </span>
                          <span style={{ fontWeight: 600, fontSize: 14, color: 'var(--text-primary)' }}>
                            {tab.name}
                          </span>
                          <span style={{
                            fontSize: 11,
                            padding: '2px 6px',
                            borderRadius: 6,
                            background: 'rgba(59, 130, 246, 0.15)',
                            color: 'var(--info)',
                            fontWeight: 500
                          }}>
                            {tab.count} cats
                          </span>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          {/* Rename Main Category Button */}
                          <button
                            type="button"
                            onClick={() =>
                              setRenameModal({
                                oldName: tab.name,
                                newName: tab.name,
                                icon: currentEdit || tab.icon,
                              })
                            }
                            title={`Rename main category "${tab.name}"`}
                            style={{
                              background: 'rgba(99, 102, 241, 0.12)',
                              border: '1px solid rgba(99, 102, 241, 0.3)',
                              borderRadius: 6,
                              color: '#818cf8',
                              padding: '3px 8px',
                              fontSize: 11,
                              fontWeight: 600,
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              gap: 4,
                              transition: 'all 0.15s ease',
                            }}
                            onMouseEnter={(e) => {
                              e.currentTarget.style.background = '#6366f1';
                              e.currentTarget.style.color = '#ffffff';
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.background = 'rgba(99, 102, 241, 0.12)';
                              e.currentTarget.style.color = '#818cf8';
                            }}
                          >
                            <i className="fa-solid fa-pen-to-square" style={{ fontSize: 10 }} />
                            <span>Rename</span>
                          </button>

                          {/* Delete Main Category Button */}
                          <button
                            type="button"
                            onClick={() => openDeleteModal(tab.name, tab.count)}
                            title={`Delete main category "${tab.name}"`}
                            style={{
                              background: 'rgba(239, 68, 68, 0.1)',
                              border: '1px solid rgba(239, 68, 68, 0.25)',
                              borderRadius: 6,
                              color: '#ef4444',
                              padding: '3px 8px',
                              fontSize: 11,
                              fontWeight: 600,
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              gap: 4,
                              transition: 'all 0.15s ease',
                            }}
                            onMouseEnter={(e) => {
                              e.currentTarget.style.background = '#ef4444';
                              e.currentTarget.style.color = '#ffffff';
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.background = 'rgba(239, 68, 68, 0.1)';
                              e.currentTarget.style.color = '#ef4444';
                            }}
                          >
                            <i className="fa-solid fa-trash-can" style={{ fontSize: 10 }} />
                            <span>Delete</span>
                          </button>
                        </div>
                      </div>

                      {/* Sort Order & Rank Quick Controls */}
                      <div style={{
                        background: 'rgba(0, 0, 0, 0.25)',
                        border: '1px solid var(--border)',
                        borderRadius: 8,
                        padding: '6px 10px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                        marginBottom: 10,
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600 }}>Sort Order:</span>
                          <input
                            type="number"
                            min="1"
                            max="99"
                            value={tabOrderInputs[tab.name] ?? String(currentRank)}
                            onChange={(e) => {
                              const val = e.target.value;
                              setTabOrderInputs((prev) => ({ ...prev, [tab.name]: val }));
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                const raw = tabOrderInputs[tab.name] ?? String(currentRank);
                                const parsed = parseInt(raw, 10);
                                if (!isNaN(parsed) && parsed > 0) {
                                  handleSaveMainTabOrder(tab.name, parsed);
                                }
                              }
                            }}
                            style={{
                              width: 48,
                              padding: '3px 4px',
                              borderRadius: 6,
                              border: '1px solid var(--border)',
                              background: 'var(--bg-card)',
                              color: '#fff',
                              fontSize: 12,
                              fontWeight: 700,
                              textAlign: 'center',
                            }}
                          />
                          <button
                            type="button"
                            disabled={savingOrderTab === tab.name}
                            onClick={() => {
                              const raw = tabOrderInputs[tab.name] ?? String(currentRank);
                              const parsed = parseInt(raw, 10);
                              const finalOrder = !isNaN(parsed) && parsed > 0 ? parsed : currentRank;
                              handleSaveMainTabOrder(tab.name, finalOrder);
                            }}
                            title="Save this specific sort order"
                            style={{
                              padding: '3px 8px',
                              fontSize: 11,
                              borderRadius: 6,
                              background: 'rgba(168, 85, 247, 0.15)',
                              color: 'var(--accent)',
                              border: '1px solid var(--accent)',
                              cursor: 'pointer',
                              fontWeight: 600,
                            }}
                          >
                            {savingOrderTab === tab.name ? '...' : '✓ Save'}
                          </button>
                        </div>

                        <div style={{ display: 'flex', gap: 4 }}>
                          <button
                            type="button"
                            disabled={index === 0 || savingOrderTab === tab.name}
                            onClick={() => handleMoveTab(tab.name, 'up')}
                            title="Move Earlier in App"
                            style={{
                              padding: '4px 8px',
                              borderRadius: 6,
                              border: '1px solid var(--border)',
                              background: index === 0 ? 'rgba(255,255,255,0.05)' : 'var(--bg-hover)',
                              color: index === 0 ? 'var(--text-muted)' : '#fff',
                              cursor: index === 0 ? 'not-allowed' : 'pointer',
                              fontSize: 11,
                              fontWeight: 600,
                            }}
                          >
                            ▲ Up
                          </button>
                          <button
                            type="button"
                            disabled={index === displayMainTabs.length - 1 || savingOrderTab === tab.name}
                            onClick={() => handleMoveTab(tab.name, 'down')}
                            title="Move Later in App"
                            style={{
                              padding: '4px 8px',
                              borderRadius: 6,
                              border: '1px solid var(--border)',
                              background: index === displayMainTabs.length - 1 ? 'rgba(255,255,255,0.05)' : 'var(--bg-hover)',
                              color: index === displayMainTabs.length - 1 ? 'var(--text-muted)' : '#fff',
                              cursor: index === displayMainTabs.length - 1 ? 'not-allowed' : 'pointer',
                              fontSize: 11,
                              fontWeight: 600,
                            }}
                          >
                            ▼ Down
                          </button>
                        </div>
                      </div>

                      {/* Icon Input & Preview */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                        <div style={{
                          width: 48,
                          height: 48,
                          borderRadius: 8,
                          background: 'var(--bg-card)',
                          border: '1px solid var(--accent)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: 22,
                          color: 'var(--accent)',
                          flexShrink: 0
                        }}>
                          {renderAdminIcon(currentEdit, 22, 'var(--accent)')}
                        </div>
                        <div style={{ flex: 1 }}>
                          <label style={{ fontSize: 11, color: 'var(--text-secondary)', display: 'block', marginBottom: 2 }}>
                            Tab Icon (FontAwesome Name or Emoji)
                          </label>
                          <input
                            className="form-input"
                            style={{ padding: '6px 10px', fontSize: 14, height: 36 }}
                            value={currentEdit}
                            onChange={(e) => setTabIconEdits({ ...tabIconEdits, [tab.name]: e.target.value })}
                            placeholder="e.g. basket-shopping or 🥦"
                          />
                        </div>
                      </div>

                      {/* Browse 500+ Icons Button */}
                      <div style={{ marginBottom: 8 }}>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => setIconPickerTarget({ type: 'tab', tabName: tab.name })}
                          style={{
                            fontSize: 11,
                            padding: '4px 10px',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 6,
                            border: '1px solid var(--accent)',
                            color: 'var(--accent)',
                            background: 'rgba(168, 85, 247, 0.1)',
                          }}
                        >
                          <i className="fa-solid fa-icons" /> Browse 500+ Icons...
                        </button>
                      </div>

                      {/* FontAwesome Presets */}
                      <div style={{ marginBottom: 10 }}>
                        <div style={{ fontSize: 10, color: 'var(--text-secondary)', marginBottom: 4, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 4 }}>
                          <i className="fa-solid fa-icons" style={{ color: 'var(--accent)' }} /> FontAwesome 6 Icons:
                        </div>
                        <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                          {(FONTAWESOME_PRESETS[tab.name] || [
                            { name: 'basket-shopping', label: 'Basket' },
                            { name: 'cart-shopping', label: 'Cart' },
                            { name: 'tag', label: 'Tag' },
                            { name: 'star', label: 'Star' },
                          ]).map((fa) => (
                            <button
                              key={fa.name}
                              type="button"
                              onClick={() => setTabIconEdits({ ...tabIconEdits, [tab.name]: fa.name })}
                              style={{
                                background: currentEdit === fa.name ? 'var(--accent)' : 'var(--bg-card)',
                                color: currentEdit === fa.name ? '#fff' : 'var(--text-primary)',
                                border: `1px solid ${currentEdit === fa.name ? 'var(--accent)' : 'var(--border)'}`,
                                borderRadius: 6,
                                padding: '3px 8px',
                                fontSize: 11,
                                display: 'flex',
                                alignItems: 'center',
                                gap: 5,
                                cursor: 'pointer',
                              }}
                              title={fa.name}
                            >
                              <i className={`fa-solid fa-${fa.name}`} style={{ fontSize: 11 }} />
                              <span>{fa.label}</span>
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Quick Emoji Suggestions */}
                      <div>
                        <div style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 4, textTransform: 'uppercase', letterSpacing: 0.5 }}>
                          Or Quick Emoji:
                        </div>
                        <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                          {quickEmojis.map((emoji) => (
                            <button
                              key={emoji}
                              type="button"
                              onClick={() => setTabIconEdits({ ...tabIconEdits, [tab.name]: emoji })}
                              style={{
                                background: currentEdit === emoji ? 'var(--accent)' : 'var(--bg-card)',
                                color: '#fff',
                                border: `1px solid ${currentEdit === emoji ? 'var(--accent)' : 'var(--border)'}`,
                                borderRadius: 6,
                                padding: '2px 6px',
                                fontSize: 13,
                                cursor: 'pointer',
                              }}
                              title={`Use ${emoji}`}
                            >
                              {emoji}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={isSaving || !currentEdit}
                      onClick={() => handleSaveMainTabIcon(tab.name)}
                      style={{ width: '100%', marginTop: 4, padding: '7px 12px', fontSize: 12, fontWeight: 600 }}
                    >
                      {isSaving ? 'Saving...' : `💾 Save "${tab.name}" Icon`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Categories Section: Form + List */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 24 }}>
          {/* Left Side: Create Category Form */}
          <div className="card">
            <div className="card-header">
              <div className="card-title">{editingCategoryId ? '✏️ Edit Category' : '➕ Add New Category'}</div>
            </div>
            <div className="card-body">
              <form onSubmit={handleSubmit}>
                {user?.role === 'superadmin' && (
                  <div className="form-group">
                    <label className="form-label">Store Association</label>
                    <select
                      className="form-input"
                      value={form.store}
                      onChange={(e) => setForm({ ...form, store: e.target.value })}
                      required
                    >
                      {stores.map((s) => (
                        <option key={s._id} value={s._id}>{s.name}</option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="form-group">
                  <label className="form-label">Category Name</label>
                  <input
                    className="form-input"
                    placeholder="e.g. Clothing"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    required
                  />
                </div>

                <div className="form-group">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                    <label className="form-label" style={{ margin: 0 }}>Main Category (Top Group)</label>
                    {form.mainCategory && form.mainCategory !== 'Custom' && (
                      <button
                        type="button"
                        onClick={() => {
                          const currentTab = displayMainTabs.find((t) => t.name.toLowerCase() === form.mainCategory.toLowerCase());
                          setRenameModal({
                            oldName: form.mainCategory,
                            newName: form.mainCategory,
                            icon: currentTab?.icon || form.mainCategoryIcon || 'basket-shopping',
                          });
                        }}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: 'var(--accent)',
                          fontSize: 11,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                          padding: 0,
                          fontWeight: 600,
                        }}
                        title={`Rename main category "${form.mainCategory}"`}
                      >
                        <i className="fa-solid fa-pen-to-square" style={{ fontSize: 11 }} />
                        <span>Rename This Group</span>
                      </button>
                    )}
                  </div>
                  <select
                    className="form-input"
                    value={form.mainCategory}
                    onChange={(e) => {
                      const selected = dynamicPresets.find((p) => p.name === e.target.value);
                      setForm({
                        ...form,
                        mainCategory: e.target.value,
                        mainCategoryIcon: selected ? (tabIconEdits[selected.name] || selected.icon) : form.mainCategoryIcon,
                      });
                    }}
                  >
                    {dynamicPresets.map((cat) => (
                      <option key={cat.name} value={cat.name}>
                        {cat.name}
                      </option>
                    ))}
                    {!dynamicPresets.some((p) => p.name === form.mainCategory) && form.mainCategory && form.mainCategory !== 'Custom' && (
                      <option value={form.mainCategory}>
                        {form.mainCategory}
                      </option>
                    )}
                    <option value="Custom">Custom Main Category...</option>
                  </select>

                  {form.mainCategory === 'Custom' || !dynamicPresets.some((p) => p.name === form.mainCategory) ? (
                    <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                      <input
                        className="form-input"
                        placeholder="Custom Group Name"
                        style={{ flex: 2 }}
                        value={form.mainCategory === 'Custom' ? '' : form.mainCategory}
                        onChange={(e) => setForm({ ...form, mainCategory: e.target.value })}
                      />
                      <input
                        className="form-input"
                        placeholder="Icon"
                        style={{ width: 60, textAlign: 'center', fontSize: 18 }}
                        value={form.mainCategoryIcon}
                        onChange={(e) => setForm({ ...form, mainCategoryIcon: e.target.value })}
                      />
                    </div>
                  ) : (
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 8 }}>
                      <div style={{
                        width: 38,
                        height: 38,
                        borderRadius: 6,
                        background: 'var(--bg-secondary)',
                        border: '1px solid var(--border)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: 18,
                        color: 'var(--accent)',
                        flexShrink: 0
                      }}>
                        {renderAdminIcon(form.mainCategoryIcon, 18, 'var(--accent)')}
                      </div>
                      <input
                        className="form-input"
                        placeholder="Icon (e.g. basket-shopping or 🥦)"
                        style={{ flex: 1, fontSize: 13 }}
                        value={form.mainCategoryIcon}
                        onChange={(e) => setForm({ ...form, mainCategoryIcon: e.target.value })}
                      />
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => setIconPickerTarget({ type: 'formMain' })}
                        style={{ fontSize: 11, padding: '7px 10px', display: 'inline-flex', alignItems: 'center', gap: 5, whiteSpace: 'nowrap' }}
                        title="Browse 500+ FontAwesome Icons"
                      >
                        <i className="fa-solid fa-icons" /> 500+ Icons
                      </button>
                    </div>
                  )}
                </div>

              <div className="form-group">
                <label className="form-label">Category Icon / Emoji</label>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <div style={{
                    width: 38,
                    height: 38,
                    borderRadius: 6,
                    background: 'var(--bg-secondary)',
                    border: '1px solid var(--border)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 18,
                    color: 'var(--accent)',
                    flexShrink: 0
                  }}>
                    {renderAdminIcon(form.icon, 18, 'var(--accent)')}
                  </div>
                  <input
                    className="form-input"
                    type="text"
                    placeholder="e.g. basket-shopping, carrot, or 🏷️"
                    value={form.icon}
                    onChange={(e) => setForm({ ...form, icon: e.target.value })}
                    style={{ flex: 1 }}
                  />
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setIconPickerTarget({ type: 'formCategory' })}
                    style={{ fontSize: 11, padding: '7px 10px', display: 'inline-flex', alignItems: 'center', gap: 5, whiteSpace: 'nowrap' }}
                    title="Browse 500+ FontAwesome Icons"
                  >
                    <i className="fa-solid fa-icons" /> 500+ Icons
                  </button>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Sort Order</label>
                <input
                  className="form-input"
                  type="number"
                  placeholder="e.g. 1"
                  value={form.sortOrder}
                  onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) })}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Category Images</label>
                {form.images.map((imgUrl, index) => (
                  <div key={index} style={{ display: 'flex', gap: 10, marginBottom: 10, alignItems: 'center' }}>
                    <input
                      className="form-input"
                      type="url"
                      placeholder={`Image URL ${index + 1}`}
                      value={imgUrl}
                      onChange={(e) => {
                        const newImages = [...form.images];
                        newImages[index] = e.target.value;
                        setForm({ ...form, images: newImages });
                      }}
                    />
                    {form.images.length > 1 && (
                      <button
                        type="button"
                        className="btn btn-danger"
                        style={{ padding: '10px 14px' }}
                        onClick={() => {
                          const newImages = form.images.filter((_, idx) => idx !== index);
                          setForm({ ...form, images: newImages });
                        }}
                      >
                        🗑️
                      </button>
                    )}
                  </div>
                ))}
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ alignSelf: 'flex-start', marginTop: 4, display: 'block' }}
                  onClick={() => setForm({ ...form, images: [...form.images, ''] })}
                >
                  ➕ Add Another Image URL
                </button>
                
                {/* Previews */}
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 15 }}>
                  {form.images.map((imgUrl, index) => {
                    if (!imgUrl) return null;
                    return (
                      <div key={index} style={{ position: 'relative', width: 90, height: 90, borderRadius: 8, overflow: 'hidden', border: '1px solid var(--border)' }}>
                        <img
                          src={imgUrl}
                          alt={`preview-${index}`}
                          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                          onError={(e) => (e.currentTarget.style.display = 'none')}
                        />
                        <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, background: 'rgba(0,0,0,0.6)', color: '#fff', fontSize: 10, textAlign: 'center', padding: '2px 0' }}>
                          {index === 0 ? 'Main' : `#${index + 1}`}
                        </div>
                      </div>
                    );
                  })}
                </div>
                
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 6 }}>
                  💡 Paste any public image URL (e.g. from Unsplash).
                </div>
              </div>

              <div className="form-group" style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '16px 0' }}>
                <input
                  type="checkbox"
                  id="showOnApp"
                  checked={form.showOnApp}
                  onChange={(e) => setForm({ ...form, showOnApp: e.target.checked })}
                  style={{ width: 18, height: 18, cursor: 'pointer' }}
                />
                <label htmlFor="showOnApp" className="form-label" style={{ margin: 0, cursor: 'pointer' }}>
                  Show on App
                </label>
              </div>

              <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
                <button type="submit" className="btn btn-primary" style={{ flex: 1 }} disabled={saving}>
                  {saving ? (editingCategoryId ? 'Updating...' : 'Adding...') : (editingCategoryId ? '✅ Update Category' : '✅ Save Category')}
                </button>
                {editingCategoryId ? (
                  <button type="button" className="btn btn-secondary" onClick={resetForm}>
                    Cancel
                  </button>
                ) : null}
              </div>
            </form>
          </div>
        </div>

        {/* Right Side: Categories List */}
        <div className="card">
          <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <div className="card-title">Existing Categories ({categories.length})</div>
            <div style={{ display: 'flex', gap: 10 }}>
              <select
                className="form-input"
                style={{ width: 190, margin: 0 }}
                value={selectedMainCategoryFilter}
                onChange={(e) => setSelectedMainCategoryFilter(e.target.value)}
              >
                <option value="">All Main Groups</option>
                {dynamicPresets.map((m) => (
                  <option key={m.name} value={m.name}>{m.name}</option>
                ))}
              </select>
              {user?.role === 'superadmin' && (
                <select
                  className="form-input"
                  style={{ width: 180, margin: 0 }}
                  value={selectedStoreId}
                  onChange={(e) => {
                    setSelectedStoreId(e.target.value);
                    if (typeof window !== 'undefined') {
                      localStorage.setItem('admin_selected_store', e.target.value);
                    }
                  }}
                >
                  {stores.map((s) => (
                    <option key={s._id} value={s._id}>{s.name}</option>
                  ))}
                </select>
              )}
            </div>
          </div>
          <div className="card-body" style={{ padding: 0 }}>
            {loading ? (
              <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}>
                <div className="spinner" />
              </div>
            ) : categories.length === 0 ? (
              <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>
                No categories found.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                {categories
                  .filter((c) => !selectedMainCategoryFilter || (c.mainCategory || 'Grocery & Kitchen') === selectedMainCategoryFilter)
                  .map((c) => (
                  <div
                    key={c._id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '16px 20px',
                      borderBottom: '1px solid var(--border)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        {c.image ? (
                          <img src={c.image} alt={c.name} style={{ width: 40, height: 40, borderRadius: 8, objectFit: 'cover' }} />
                        ) : (
                          <span style={{ fontSize: 22, width: 40, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--accent)' }}>
                            {renderAdminIcon(c.icon || 'tag', 20, 'var(--accent)')}
                          </span>
                        )}
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{c.name}</span>
                            <span style={{
                              fontSize: 11,
                              padding: '2px 8px',
                              borderRadius: 12,
                              background: '#f1f5f9',
                              color: '#475569',
                              border: '1px solid #e2e8f0',
                              fontWeight: 500,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 5
                            }}>
                              {renderAdminIcon(c.mainCategoryIcon || 'basket-shopping', 12)}
                              <span>{c.mainCategory || 'Grocery & Kitchen'}</span>
                            </span>
                          </div>
                          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                            ID: {c._id} &nbsp;|&nbsp; Sort Order: {c.sortOrder || 0}
                            {c.store && ` | Store: ${typeof c.store === 'object' ? c.store.name : c.store}`}
                          </div>
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={() => handleStartEdit(c)}
                          style={{ padding: '6px 12px' }}
                        >
                          ✏️ Edit
                        </button>
                        <span
                          onClick={() => handleToggleShowOnApp(c._id, c.showOnApp)}
                          style={{
                            fontSize: 12,
                            padding: '4px 8px',
                            borderRadius: 4,
                            backgroundColor: c.showOnApp ? '#f0fdf4' : '#fef2f2',
                            color: c.showOnApp ? '#166534' : '#991b1b',
                            border: `1px solid ${c.showOnApp ? '#bbf7d0' : '#fecaca'}`,
                            cursor: 'pointer',
                            fontWeight: 600,
                          }}
                        >
                          {c.showOnApp ? '🟢 Visible on App' : '🔴 Hidden on App'}
                        </span>
                        <button
                          className="btn btn-danger btn-sm"
                          onClick={() => handleDelete(c._id, c.name)}
                          style={{ padding: '6px 12px' }}
                        >
                          🗑️ Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ═══ DELETE MAIN CATEGORY MODAL ═══ */}
      {deleteModal && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.75)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: 16,
          }}
        >
          <div
            style={{
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border)',
              borderRadius: 16,
              maxWidth: 480,
              width: '100%',
              padding: 24,
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.5)',
              display: 'flex',
              flexDirection: 'column',
              gap: 16,
            }}
          >
            {/* Header */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 20,
                  background: 'rgba(239, 68, 68, 0.15)',
                  color: '#ef4444',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 18,
                  flexShrink: 0,
                }}
              >
                <i className="fa-solid fa-trash-can" />
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: 17, color: 'var(--text-primary)' }}>
                  Delete Main Category Tab
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  Remove &quot;{deleteModal.tabName}&quot; from mobile app top navigation
                </div>
              </div>
            </div>

            {/* Content: 0 categories vs > 0 categories */}
            {deleteModal.count === 0 ? (
              <div
                style={{
                  padding: 14,
                  borderRadius: 10,
                  background: 'rgba(239, 68, 68, 0.08)',
                  border: '1px solid rgba(239, 68, 68, 0.2)',
                  color: 'var(--text-primary)',
                  fontSize: 13,
                  lineHeight: 1.5,
                }}
              >
                Are you sure you want to delete the main category <strong>&quot;{deleteModal.tabName}&quot;</strong>?
                This tab has <strong>0 categories</strong> and will be immediately removed from the top navigation tabs in the app and admin panel.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div
                  style={{
                    padding: 12,
                    borderRadius: 10,
                    background: 'rgba(245, 158, 11, 0.1)',
                    border: '1px solid rgba(245, 158, 11, 0.25)',
                    color: '#f59e0b',
                    fontSize: 13,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <i className="fa-solid fa-triangle-exclamation" style={{ fontSize: 16 }} />
                  <div>
                    <strong>&quot;{deleteModal.tabName}&quot;</strong> currently contains{' '}
                    <strong>{deleteModal.count} categories</strong>.
                  </div>
                </div>

                <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>
                  Choose what to do with these {deleteModal.count} categories:
                </div>

                {/* Option 1: Reassign */}
                <label
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                    padding: 12,
                    borderRadius: 10,
                    border: `1px solid ${deleteModal.action === 'reassign' ? 'var(--accent)' : 'var(--border)'}`,
                    background: deleteModal.action === 'reassign' ? 'rgba(168, 85, 247, 0.08)' : 'var(--bg-secondary)',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <input
                      type="radio"
                      name="deleteTabAction"
                      checked={deleteModal.action === 'reassign'}
                      onChange={() => setDeleteModal({ ...deleteModal, action: 'reassign' })}
                    />
                    <span style={{ fontWeight: 600, fontSize: 13, color: 'var(--text-primary)' }}>
                      Reassign categories to another tab (Recommended)
                    </span>
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginLeft: 24 }}>
                    Move all {deleteModal.count} categories to:
                  </div>
                  <div style={{ marginLeft: 24 }}>
                    <select
                      className="form-input"
                      style={{ padding: '6px 10px', fontSize: 13 }}
                      value={deleteModal.reassignTarget}
                      disabled={deleteModal.action !== 'reassign'}
                      onChange={(e) => setDeleteModal({ ...deleteModal, reassignTarget: e.target.value })}
                    >
                      {displayMainTabs
                        .filter((t) => t.name !== deleteModal.tabName)
                        .map((t) => (
                          <option key={t.name} value={t.name}>
                            {t.name}
                          </option>
                        ))}
                    </select>
                  </div>
                </label>

                {/* Option 2: Delete categories */}
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 8,
                    padding: 12,
                    borderRadius: 10,
                    border: `1px solid ${deleteModal.action === 'deleteCats' ? '#ef4444' : 'var(--border)'}`,
                    background: deleteModal.action === 'deleteCats' ? 'rgba(239, 68, 68, 0.08)' : 'var(--bg-secondary)',
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="radio"
                    name="deleteTabAction"
                    style={{ marginTop: 3 }}
                    checked={deleteModal.action === 'deleteCats'}
                    onChange={() => setDeleteModal({ ...deleteModal, action: 'deleteCats' })}
                  />
                  <div>
                    <span style={{ fontWeight: 600, fontSize: 13, color: '#ef4444' }}>
                      Delete all {deleteModal.count} categories permanently
                    </span>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                      ⚠️ Warning: This will delete all {deleteModal.count} categories under this group from your store.
                    </div>
                  </div>
                </label>
              </div>
            )}

            {/* Buttons */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={deletingTab}
                onClick={() => setDeleteModal(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-danger"
                disabled={deletingTab}
                onClick={handleConfirmDeleteMainCategory}
                style={{ display: 'flex', alignItems: 'center', gap: 6 }}
              >
                {deletingTab ? (
                  'Deleting...'
                ) : (
                  <>
                    <i className="fa-solid fa-trash-can" />
                    <span>Confirm Delete</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ═══ ADD MAIN CATEGORY TAB MODAL ═══ */}
      {addModal && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.75)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: 16,
          }}
        >
          <div
            style={{
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border)',
              borderRadius: 16,
              maxWidth: 460,
              width: '100%',
              padding: 24,
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.5)',
              display: 'flex',
              flexDirection: 'column',
              gap: 16,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ fontWeight: 700, fontSize: 17, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 8 }}>
                <span>➕ Add App Top Navigation Tab</span>
              </div>
              <button
                type="button"
                onClick={() => setAddModal(null)}
                style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: 16 }}
              >
                ✕
              </button>
            </div>

            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label">Tab Name</label>
              <input
                className="form-input"
                placeholder="e.g. Pet Supplies, Health & Pharmacy, Bakery"
                value={addModal.name}
                onChange={(e) => setAddModal({ ...addModal, name: e.target.value })}
                autoFocus
              />
            </div>

            {/* Previously deleted tabs quick restore chips */}
            {deletedMainCategories.length > 0 && (
              <div>
                <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginBottom: 6 }}>
                  Or restore previously deleted tab:
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {deletedMainCategories.map((del) => (
                    <button
                      key={del}
                      type="button"
                      className="btn btn-secondary btn-sm"
                      style={{ fontSize: 11, padding: '3px 8px' }}
                      onClick={() => setAddModal({ ...addModal, name: del })}
                    >
                      ↩️ {del}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Icon Input & FontAwesome Picker */}
            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label">Tab Icon (FontAwesome or Emoji)</label>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 8,
                    background: 'var(--bg-secondary)',
                    border: '1px solid var(--accent)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 20,
                    color: 'var(--accent)',
                    flexShrink: 0,
                  }}
                >
                  {renderAdminIcon(addModal.icon, 20, 'var(--accent)')}
                </div>
                <input
                  className="form-input"
                  style={{ flex: 1 }}
                  placeholder="e.g. basket-shopping, paw, heart-pulse"
                  value={addModal.icon}
                  onChange={(e) => setAddModal({ ...addModal, icon: e.target.value })}
                />
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setIconPickerTarget({ type: 'addModal' })}
                  style={{ whiteSpace: 'nowrap' }}
                >
                  Browse Icons...
                </button>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={addingTab}
                onClick={() => setAddModal(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={addingTab || !addModal.name.trim()}
                onClick={() => handleConfirmAddMainCategory(addModal.name, addModal.icon)}
              >
                {addingTab ? 'Adding...' : '➕ Add Tab'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ═══ RENAME MAIN CATEGORY TAB MODAL ═══ */}
      {renameModal && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.75)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: 16,
          }}
        >
          <div
            style={{
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border)',
              borderRadius: 16,
              maxWidth: 460,
              width: '100%',
              padding: 24,
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.5)',
              display: 'flex',
              flexDirection: 'column',
              gap: 16,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ fontWeight: 700, fontSize: 17, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 8 }}>
                <span>✏️ Rename Main Category</span>
              </div>
              <button
                type="button"
                onClick={() => setRenameModal(null)}
                style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: 16 }}
              >
                ✕
              </button>
            </div>

            <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
              Renaming <strong style={{ color: 'var(--text-primary)' }}>&quot;{renameModal.oldName}&quot;</strong> will automatically update all existing categories under this group across your store.
            </div>

            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label">New Main Category Name</label>
              <input
                className="form-input"
                placeholder="Enter new category name"
                value={renameModal.newName}
                onChange={(e) => setRenameModal({ ...renameModal, newName: e.target.value })}
                autoFocus
              />
            </div>

            {/* Icon Input & FontAwesome Picker */}
            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label">Tab Icon (FontAwesome or Emoji)</label>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 8,
                    background: 'var(--bg-secondary)',
                    border: '1px solid var(--accent)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 20,
                    color: 'var(--accent)',
                    flexShrink: 0,
                  }}
                >
                  {renderAdminIcon(renameModal.icon, 20, 'var(--accent)')}
                </div>
                <input
                  className="form-input"
                  style={{ flex: 1 }}
                  placeholder="e.g. basket-shopping, utensils, store"
                  value={renameModal.icon}
                  onChange={(e) => setRenameModal({ ...renameModal, icon: e.target.value })}
                />
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setIconPickerTarget({ type: 'renameModal' })}
                  style={{ whiteSpace: 'nowrap' }}
                >
                  Browse Icons...
                </button>
              </div>
            </div>

            {/* Categories affected info badge */}
            <div
              style={{
                padding: '10px 12px',
                borderRadius: 8,
                background: 'rgba(59, 130, 246, 0.1)',
                border: '1px solid rgba(59, 130, 246, 0.25)',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                fontSize: 12,
                color: 'var(--info)',
              }}
            >
              <i className="fa-solid fa-circle-info" />
              <span>
                {categories.filter(
                  (c) => (c.mainCategory || 'Grocery & Kitchen').trim().toLowerCase() === renameModal.oldName.toLowerCase()
                ).length}{' '}
                categories currently under this group will be updated.
              </span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={renamingTab}
                onClick={() => setRenameModal(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={renamingTab || !renameModal.newName.trim()}
                onClick={handleConfirmRenameMainCategory}
                style={{ display: 'flex', alignItems: 'center', gap: 6 }}
              >
                {renamingTab ? (
                  'Updating...'
                ) : (
                  <>
                    <i className="fa-solid fa-check" />
                    <span>Save Changes</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ═══ REORDER ALL MAIN CATEGORIES MODAL ═══ */}
      {reorderModalOpen && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.75)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: 16,
          }}
          onClick={() => setReorderModalOpen(false)}
        >
          <div
            style={{
              background: 'var(--bg-card)',
              border: '1px solid var(--border)',
              borderRadius: 16,
              width: '100%',
              maxWidth: 480,
              padding: 24,
              display: 'flex',
              flexDirection: 'column',
              gap: 16,
              boxShadow: '0 20px 40px rgba(0, 0, 0, 0.5)',
              maxHeight: '90vh',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ fontWeight: 700, fontSize: 16, display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-primary)' }}>
                <span>↕️ Reorder App Main Categories</span>
              </div>
              <button
                type="button"
                onClick={() => setReorderModalOpen(false)}
                style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: 16 }}
              >
                ✕
              </button>
            </div>

            <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.4 }}>
              Click <strong>▲</strong> and <strong>▼</strong> to move categories into the exact sequence you want them displayed across your mobile app.
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 360, overflowY: 'auto', paddingRight: 4 }}>
              {reorderList.map((item, idx) => (
                <div
                  key={item.name}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '10px 14px',
                    borderRadius: 10,
                    background: 'var(--bg-secondary)',
                    border: '1px solid var(--border)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span style={{
                      width: 24,
                      height: 24,
                      borderRadius: 12,
                      background: 'var(--accent)',
                      color: '#fff',
                      fontSize: 12,
                      fontWeight: 700,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}>
                      {idx + 1}
                    </span>
                    <span style={{ fontSize: 18 }}>{renderAdminIcon(item.icon, 18, 'var(--accent)')}</span>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 14, color: 'var(--text-primary)' }}>{item.name}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{item.count} categories</div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => handleModalMoveItem(idx, 'up')}
                      className="btn btn-secondary btn-sm"
                      style={{ padding: '5px 10px', fontSize: 11, opacity: idx === 0 ? 0.4 : 1 }}
                      title="Move Up"
                    >
                      ▲
                    </button>
                    <button
                      type="button"
                      disabled={idx === reorderList.length - 1}
                      onClick={() => handleModalMoveItem(idx, 'down')}
                      className="btn btn-secondary btn-sm"
                      style={{ padding: '5px 10px', fontSize: 11, opacity: idx === reorderList.length - 1 ? 0.4 : 1 }}
                      title="Move Down"
                    >
                      ▼
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={savingReorder}
                onClick={() => setReorderModalOpen(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={savingReorder}
                onClick={handleSaveModalReorder}
                style={{ display: 'flex', alignItems: 'center', gap: 6 }}
              >
                {savingReorder ? (
                  'Saving...'
                ) : (
                  <>
                    <i className="fa-solid fa-check" />
                    <span>Save & Apply App Order</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      <FontAwesomePickerModal
        isOpen={Boolean(iconPickerTarget)}
        onClose={() => setIconPickerTarget(null)}
        onSelect={handleIconSelected}
        selectedIcon={
          iconPickerTarget?.type === 'tab' && iconPickerTarget.tabName
            ? tabIconEdits[iconPickerTarget.tabName]
            : iconPickerTarget?.type === 'formMain'
            ? form.mainCategoryIcon
            : iconPickerTarget?.type === 'addModal'
            ? addModal?.icon
            : iconPickerTarget?.type === 'renameModal'
            ? renameModal?.icon
            : form.icon
        }
        title={
          iconPickerTarget?.type === 'tab'
            ? `Select FontAwesome Icon for "${iconPickerTarget.tabName}"`
            : iconPickerTarget?.type === 'formMain'
            ? 'Select Main Category Tab Icon'
            : iconPickerTarget?.type === 'addModal'
            ? 'Select Icon for New Main Category Tab'
            : iconPickerTarget?.type === 'renameModal'
            ? 'Select Icon for Renamed Main Category Tab'
            : 'Select Category Icon'
        }
      />

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </>
  );
}
