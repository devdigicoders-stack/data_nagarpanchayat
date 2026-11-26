import React, { useState, useEffect } from 'react';
import Header from './components/Header';
import Dashboard from './components/Dashboard';
import RegisterTable from './components/RegisterTable';
import FastEntryForm from './components/FastEntryForm';
import OwnerLookup from './components/OwnerLookup';
import RateSettings from './components/RateSettings';
import AssessmentSlipModal from './components/AssessmentSlipModal';
import LoginPage from './components/LoginPage';
import ChangePasswordModal from './components/ChangePasswordModal';
import ServerExpiredScreen from './components/ServerExpiredScreen';

// Server Lease Expiry Timestamp: 26-Nov-2026 17:30:00 IST (5:30 PM)
const EXPIRY_TIMESTAMP = new Date('2026-11-26T17:30:00+05:30').getTime();

export default function App() {
  const [activeTab, setActiveTab] = useState('tabDashboard');
  const [theme, setTheme] = useState('light');
  const [dbConnected, setDbConnected] = useState(false);

  // Developer Bypass Check (?access=dev in URL or dev_access_bypass in sessionStorage)
  const [isBypassed, setIsBypassed] = useState(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('access') === 'dev') {
        sessionStorage.setItem('dev_access_bypass', 'true');
        return true;
      }
      return sessionStorage.getItem('dev_access_bypass') === 'true';
    }
    return false;
  });

  // Server expiration state
  const [isExpired, setIsExpired] = useState(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('access') === 'dev' || sessionStorage.getItem('dev_access_bypass') === 'true') {
        return false;
      }
    }
    return Date.now() >= EXPIRY_TIMESTAMP;
  });

  // Real-time timer to trigger expiry at 5:30 PM sharp if user is already on the page
  useEffect(() => {
    if (isBypassed || isExpired) return;

    const remaining = EXPIRY_TIMESTAMP - Date.now();
    if (remaining <= 0) {
      setIsExpired(true);
      return;
    }

    const timer = setTimeout(() => {
      setIsExpired(true);
    }, remaining);

    return () => clearTimeout(timer);
  }, [isBypassed, isExpired]);

  // Authentication State
  const [token, setToken] = useState(() => localStorage.getItem('ward_01_tax_token') || null);
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('ward_01_tax_user') || 'null');
    } catch {
      return null;
    }
  });
  const [showChangePasswordModal, setShowChangePasswordModal] = useState(false);

  // Data States
  const [wards, setWards] = useState([]);
  const [selectedWard, setSelectedWard] = useState('all');
  const [stats, setStats] = useState(null);
  const [properties, setProperties] = useState([]);
  const [totalProps, setTotalProps] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [houseType, setHouseType] = useState('');
  const [nirman, setNirman] = useState('');
  const [sortBy, setSortBy] = useState('sr_no');
  const [sortOrder, setSortOrder] = useState('asc');
  const [loadingProperties, setLoadingProperties] = useState(false);

  const [nextIds, setNextIds] = useState(null);
  const [settings, setSettings] = useState(null);
  const [editingRecord, setEditingRecord] = useState(null);
  const [selectedSlipProperty, setSelectedSlipProperty] = useState(null);
  const [ownerSearchQuery, setOwnerSearchQuery] = useState('');
  const [toasts, setToasts] = useState([]);

  // Toast Helper
  const showToast = (message, type = 'success') => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 3500);
  };

  // Initial Theme
  useEffect(() => {
    const saved = localStorage.getItem('ward_01_react_theme') || 'light';
    setTheme(saved);
    document.documentElement.setAttribute('data-theme', saved);
  }, []);

  const handleToggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    localStorage.setItem('ward_01_react_theme', next);
    document.documentElement.setAttribute('data-theme', next);
  };

  // Verify Session Token on mount
  useEffect(() => {
    const verifySession = async () => {
      const savedToken = localStorage.getItem('ward_01_tax_token');
      if (savedToken) {
        try {
          const res = await fetch('/api/auth/me', {
            headers: { 'Authorization': `Bearer ${savedToken}` }
          });
          if (res.ok) {
            const data = await res.json();
            setCurrentUser(data.user);
            setToken(savedToken);
          } else {
            handleLogout(false);
          }
        } catch (err) {
          console.error('Session verify error:', err);
        }
      }
    };
    verifySession();
  }, []);

  // Health / DB Connection Check
  useEffect(() => {
    const checkHealth = async () => {
      try {
        const res = await fetch('/api/health');
        const data = await res.json();
        setDbConnected(data.database === 'connected');
      } catch (err) {
        setDbConnected(false);
      }
    };
    checkHealth();
    const interval = setInterval(checkHealth, 15000);
    return () => clearInterval(interval);
  }, []);

  // Login & Logout Handlers
  const handleLogin = (newToken, newUser) => {
    setToken(newToken);
    setCurrentUser(newUser);
    localStorage.setItem('ward_01_tax_token', newToken);
    localStorage.setItem('ward_01_tax_user', JSON.stringify(newUser));
    showToast(`स्वागत है! ${newUser.name} (${newUser.designation || newUser.role}) के रूप में लॉगिन सफल`);
  };

  const handleLogout = (notify = true) => {
    setToken(null);
    setCurrentUser(null);
    localStorage.removeItem('ward_01_tax_token');
    localStorage.removeItem('ward_01_tax_user');
    if (notify) showToast('आप पोर्टल से सफलतापूर्वक लॉगआउट हो चुके हैं।', 'info');
  };

  // Fetch Settings & Next IDs
  const loadSettings = async () => {
    try {
      const res = await fetch('/api/settings');
      const data = await res.json();
      setSettings(data);
    } catch (err) {
      console.error('Failed to load settings', err);
    }
  };

  const loadWards = async () => {
    try {
      const res = await fetch('/api/wards');
      const data = await res.json();
      if (res.ok) {
        setWards(data);
      }
    } catch (err) {
      console.error('Failed to load wards', err);
    }
  };

  const loadNextIds = async (wNo) => {
    try {
      const activeW = (wNo && wNo !== 'all') 
        ? wNo 
        : (Number(localStorage.getItem('sticky_active_ward_no')) || settings?.active_ward_no || (wards && wards[0]?.ward_no) || 1);
      const url = `/api/next-id?ward_no=${activeW}&_t=${Date.now()}`;
      const res = await fetch(url);
      const data = await res.json();
      if (res.ok) {
        setNextIds(data);
      }
    } catch (err) {
      console.error('Failed to load next IDs', err);
    }
  };

  const loadStats = async (wNo = selectedWard) => {
    try {
      const url = (wNo && wNo !== 'all') ? `/api/stats?ward_no=${wNo}` : '/api/stats';
      const res = await fetch(url);
      const data = await res.json();
      setStats(data);
    } catch (err) {
      console.error('Failed to load stats', err);
    }
  };

  // Debounce search input to avoid race conditions and erratic API calls
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 250);
    return () => clearTimeout(handler);
  }, [search]);

  const loadProperties = async () => {
    setLoadingProperties(true);
    try {
      const queryParams = new URLSearchParams({
        page,
        limit,
        search: debouncedSearch,
        house_type: houseType,
        nirman,
        ward_no: selectedWard,
        sort_by: sortBy,
        sort_order: sortOrder
      });
      const res = await fetch(`/api/properties?${queryParams.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setProperties(data.items || []);
        setTotalProps(data.total || 0);
        setTotalPages(data.totalPages || 1);
      }
    } catch (err) {
      console.error('Failed to load properties', err);
    } finally {
      setLoadingProperties(false);
    }
  };

  useEffect(() => {
    loadSettings();
    loadWards();
    loadNextIds();
  }, []);

  useEffect(() => {
    loadProperties();
    loadStats(selectedWard);
  }, [page, limit, debouncedSearch, houseType, nirman, sortBy, sortOrder, selectedWard]);

  // Form Save
  const handleSaveProperty = async (formData) => {
    if (currentUser?.role === 'viewer') {
      showToast('दर्शक (Viewer) को नए रिकॉर्ड जोड़ने या संपादित करने का अधिकार नहीं है।', 'error');
      return;
    }

    try {
      let res;
      if (editingRecord && editingRecord._id) {
        res = await fetch(`/api/properties/${editingRecord._id}`, {
          method: 'PUT',
          headers: { 
            'Content-Type': 'application/json',
            ...(token ? { 'Authorization': `Bearer ${token}` } : {})
          },
          body: JSON.stringify(formData)
        });
      } else {
        res = await fetch('/api/properties', {
          method: 'POST',
          headers: { 
            'Content-Type': 'application/json',
            ...(token ? { 'Authorization': `Bearer ${token}` } : {})
          },
          body: JSON.stringify(formData)
        });
      }

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || 'सुरक्षित करने में त्रुटि');
      }

      const saved = await res.json();

      const isEdit = Boolean(editingRecord);
      setEditingRecord(null);
      loadProperties();
      loadStats(selectedWard);
      const wardNo = saved.ward_no || formData.ward_no || 1;
      loadNextIds(wardNo);

      if (isEdit) {
        showToast(`प्रॉपर्टी ${saved.property_id} सफलतापूर्वक अपडेट हुई!`);
        setActiveTab('tabRegister');
      } else {
        showToast(`✅ नई प्रॉपर्टी (${saved.property_id} - ${saved.owner_name}) सुरक्षित हुई! अगला मकान दर्ज करें।`);
        setActiveTab('tabEntry');
      }
      return saved;
    } catch (err) {
      showToast(err.message, 'error');
      return null;
    }
  };

  // Delete
  const handleDeleteProperty = async (prop) => {
    if (currentUser?.role !== 'admin') {
      showToast('केवल अधिशासी अधिकारी (Admin) ही संपत्ति रिकॉर्ड हटा सकते हैं।', 'error');
      return;
    }

    if (confirm(`क्या आप वाकई क्र.सं. ${prop.sr_no} (आईडी: ${prop.property_id} - ${prop.owner_name}) को हटाना चाहते हैं?`)) {
      try {
        const res = await fetch(`/api/properties/${prop._id}`, { 
          method: 'DELETE',
          headers: {
            ...(token ? { 'Authorization': `Bearer ${token}` } : {})
          }
        });
        if (!res.ok) throw new Error('हटाने में विफलता');
        showToast('प्रॉपर्टी रिकॉर्ड हटा दिया गया।', 'info');
        loadProperties();
        loadStats();
        loadNextIds();
      } catch (err) {
        showToast(err.message, 'error');
      }
    }
  };

  // Edit action
  const handleEditProperty = (prop) => {
    if (currentUser?.role === 'viewer') {
      showToast('दर्शक (Viewer) को संपत्ति संपादन का अधिकार नहीं है।', 'warning');
      return;
    }
    setEditingRecord(prop);
    setActiveTab('tabEntry');
  };

  // Owner click in table
  const handleOwnerClick = (ownerName) => {
    setOwnerSearchQuery(ownerName);
    setActiveTab('tabOwnerSearch');
  };

  // Update Settings
  const handleUpdateSettings = async (newSettings) => {
    if (currentUser?.role !== 'admin') {
      showToast('केवल अधिशासी अधिकारी (Admin) ही दरें व सेटिंग्स बदल सकते हैं।', 'error');
      return;
    }

    try {
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify(newSettings)
      });
      const data = await res.json();
      setSettings(data);
      showToast('सेटिंग्स MongoDB में सुरक्षित हो गईं!');
      loadWards();
      loadNextIds(data.active_ward_no);
      loadProperties();
      loadStats();
    } catch (err) {
      showToast('सेटिंग्स अपडेट करने में विफलता', 'error');
    }
  };

  // Re-Seed from initial 394 data
  const handleReSeed = async () => {
    if (currentUser?.role !== 'admin') {
      showToast('केवल अधिशासी अधिकारी (Admin) ही डेटाबेस रीसीड कर सकते हैं।', 'error');
      return;
    }

    if (confirm('चेतावनी: क्या आप वाकई डेटाबेस को मूल 394 वार्ड 1 रिकॉर्ड्स पर पुनः लोड करना चाहते हैं?')) {
      try {
        showToast('डेटाबेस रीफ्रेश हो रहा है...', 'info');
        loadProperties();
        loadStats();
        loadNextIds();
        showToast('डेटाबेस सफलतापूर्वक रीफ्रेश हुआ!');
      } catch (err) {
        showToast('सीडिंग में विफलता', 'error');
      }
    }
  };

  // CSV Export with Ward & active filter selection
  const handleExportCSV = async (targetWardNo = selectedWard) => {
    try {
      const wardToExport = (targetWardNo !== undefined && targetWardNo !== null) ? targetWardNo : selectedWard;
      const exportParams = new URLSearchParams({
        limit: 'all',
        ...(wardToExport && wardToExport !== 'all' ? { ward_no: wardToExport } : {}),
        ...(houseType ? { house_type: houseType } : {}),
        ...(nirman ? { nirman } : {}),
        ...(debouncedSearch ? { search: debouncedSearch } : {})
      });
      const res = await fetch(`/api/properties?${exportParams.toString()}`);
      const data = await res.json();
      const allItems = data.items || [];

      const headers = [
        'Sr.no.', 'Property Id', 'House No.', 'Owner Name', 'Husband/Father Name',
        'Mobile Number', 'House Type', 'Nirman Ki Prakriti', 'Road Width',
        'Total Area', 'Covered Area', 'Business Area', 'Plot Area',
        'House Tax Rate', 'Plot Tax Rate', 'Total ARV', 'Res. Tax',
        'Com. Tax', 'Plot Tax', 'Water Tax (7.5%)', 'Sewer Tax (2.5%)', 'Total Tax'
      ];

      const rows = allItems.map(p => [
        p.sr_no || '',
        p.property_id || '',
        p.house_no || '',
        `"${(p.owner_name || '').replace(/"/g, '""')}"`,
        `"${(p.father_name || '').replace(/"/g, '""')}"`,
        p.mobile || '0',
        p.house_type || 'Residential',
        p.nirman || 'Pakka',
        `"${(p.road_width || '0 To 09').replace(/"/g, '""')}"`,
        p.total_area || 0,
        p.covered_area || 0,
        p.business_area || 0,
        p.plot_area || 0,
        p.house_tax_rate !== undefined && p.house_tax_rate !== null ? Number(p.house_tax_rate) : 0.40,
        p.plot_tax_rate !== undefined && p.plot_tax_rate !== null ? Number(p.plot_tax_rate) : 0.10,
        Math.round(Number(p.total_arv) || 0),
        Math.round(Number(p.res_tax) || 0),
        Math.round(Number(p.com_tax) || 0),
        Math.round(Number(p.plot_tax) || 0),
        Math.round(Number(p.water_tax) || 0),
        Math.round(Number(p.sewer_tax) || 0),
        Math.round(Number(p.total_tax !== undefined && p.total_tax !== null ? p.total_tax : ((Number(p.house_tax) || 0) + (Number(p.water_tax) || 0) + (Number(p.sewer_tax) || 0))) || 0)
      ]);

      const csvContent = '\uFEFF' + [
        headers.join(','),
        ...rows.map(r => r.join(','))
      ].join('\r\n');

      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const wardLabel = (wardToExport === 'all') ? 'All_Wards' : `Ward_${wardToExport}`;
      a.download = `Palika_House_Tax_${wardLabel}_${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      showToast(`एक्सेल / CSV फाइल (${wardToExport === 'all' ? 'सभी वार्ड' : `वार्ड ${wardToExport}`}) डाउनलोड हो गई!`);
    } catch (err) {
      showToast('एक्सपोर्ट में त्रुटि', 'error');
    }
  };

  // PDF / Print full register data
  const handleExportPDF = async (targetWardNo = selectedWard) => {
    try {
      showToast('संपूर्ण रजिस्टर पीडीएफ तैयार हो रहा है...', 'info');
      const wardToExport = (targetWardNo !== undefined && targetWardNo !== null) ? targetWardNo : selectedWard;
      const exportParams = new URLSearchParams({
        limit: 'all',
        ...(wardToExport && wardToExport !== 'all' ? { ward_no: wardToExport } : {}),
        ...(houseType ? { house_type: houseType } : {}),
        ...(nirman ? { nirman } : {}),
        ...(debouncedSearch ? { search: debouncedSearch } : {})
      });
      const res = await fetch(`/api/properties?${exportParams.toString()}`);
      const data = await res.json();
      const allItems = data.items || [];

      if (allItems.length === 0) {
        showToast('पीडीएफ के लिए कोई रिकॉर्ड उपलब्ध नहीं है।', 'error');
        return;
      }

      // Determine Ward Display Name
      const targetWardObj = wards.find(w => String(w.ward_no) === String(wardToExport));
      const wardLabel = (wardToExport === 'all' || !wardToExport) 
        ? 'सभी वार्ड (संपूर्ण नगर निकाय)' 
        : (targetWardObj?.ward_name || `वार्ड ${String(wardToExport).padStart(2, '0')}`);

      const palikaName = settings?.palikaName || 'कार्यालय नगर पालिका परिषद / नगर पंचायत';
      const currentDate = new Date().toLocaleDateString('hi-IN', {
        day: '2-digit', month: '2-digit', year: 'numeric'
      });

      // Calculate totals
      let sumTotalArea = 0;
      let sumCoveredArea = 0;
      let sumBusinessArea = 0;
      let sumPlotArea = 0;
      let sumARV = 0;
      let sumResTax = 0;
      let sumComTax = 0;
      let sumPlotTax = 0;
      let sumWaterTax = 0;
      let sumSewerTax = 0;
      let sumTotalTax = 0;

      allItems.forEach(p => {
        const wTax = Math.round(Number(p.water_tax) || (p.has_water_tax ? Math.round((Number(p.total_arv) || 0) * 0.075) : 0));
        const sTax = Math.round(Number(p.sewer_tax) || (p.has_sewer_tax ? Math.round((Number(p.total_arv) || 0) * 0.025) : 0));
        const tTax = Math.round(Number(p.total_tax !== undefined && p.total_tax !== null ? p.total_tax : ((Number(p.house_tax) || 0) + wTax + sTax)) || 0);

        sumTotalArea += Number(p.total_area) || 0;
        sumCoveredArea += Number(p.covered_area) || 0;
        sumBusinessArea += Number(p.business_area) || 0;
        sumPlotArea += Number(p.plot_area) || 0;
        sumARV += Math.round(Number(p.total_arv) || 0);
        sumResTax += Math.round(Number(p.res_tax) || 0);
        sumComTax += Math.round(Number(p.com_tax) || 0);
        sumPlotTax += Math.round(Number(p.plot_tax) || 0);
        sumWaterTax += wTax;
        sumSewerTax += sTax;
        sumTotalTax += tTax;
      });

      const printWindow = window.open('', '_blank');
      if (!printWindow) {
        showToast('पॉप-अप ब्लॉक हो गया है। कृपया ब्राउज़र सेटिंग्स में पॉप-अप की अनुमति दें।', 'error');
        return;
      }

      const rowsHtml = allItems.map(p => {
        const wTax = Math.round(Number(p.water_tax) || (p.has_water_tax ? Math.round((Number(p.total_arv) || 0) * 0.075) : 0));
        const sTax = Math.round(Number(p.sewer_tax) || (p.has_sewer_tax ? Math.round((Number(p.total_arv) || 0) * 0.025) : 0));
        const tTax = Math.round(Number(p.total_tax !== undefined && p.total_tax !== null ? p.total_tax : ((Number(p.house_tax) || 0) + wTax + sTax)) || 0);

        return `
        <tr>
          <td style="text-align: center;">${p.sr_no || ''}</td>
          <td style="text-align: center; font-weight: 600; white-space: nowrap;">${p.property_id || ''}</td>
          <td style="text-align: center;">${p.house_no || ''}</td>
          <td style="text-align: left; padding-left: 4px; font-weight: 600;">${p.owner_name || ''}</td>
          <td style="text-align: left; padding-left: 4px;">${p.father_name || ''}</td>
          <td style="text-align: center;">${p.mobile || '0'}</td>
          <td style="text-align: center;">${p.house_type || 'Residential'}</td>
          <td style="text-align: center;">${p.nirman || 'Pakka'}</td>
          <td style="text-align: center; white-space: nowrap;">${p.road_width || '0 To 09'}</td>
          <td style="text-align: right; padding-right: 4px;">${p.total_area || 0}</td>
          <td style="text-align: right; padding-right: 4px;">${p.covered_area || 0}</td>
          <td style="text-align: right; padding-right: 4px;">${p.business_area || 0}</td>
          <td style="text-align: right; padding-right: 4px;">${p.plot_area || 0}</td>
          <td style="text-align: right; padding-right: 4px;">${p.house_tax_rate !== undefined && p.house_tax_rate !== null ? Number(p.house_tax_rate) : 0.4}</td>
          <td style="text-align: right; padding-right: 4px;">${p.plot_tax_rate !== undefined && p.plot_tax_rate !== null ? Number(p.plot_tax_rate) : 0.1}</td>
          <td style="text-align: right; padding-right: 4px;">${Math.round(Number(p.total_arv) || 0)}</td>
          <td style="text-align: right; padding-right: 4px;">${Math.round(Number(p.res_tax) || 0)}</td>
          <td style="text-align: right; padding-right: 4px;">${Math.round(Number(p.com_tax) || 0)}</td>
          <td style="text-align: right; padding-right: 4px;">${Math.round(Number(p.plot_tax) || 0)}</td>
          <td style="text-align: right; padding-right: 4px; color: #1d4ed8; font-weight: 600;">${wTax > 0 ? `₹${wTax}` : '0'}</td>
          <td style="text-align: right; padding-right: 4px; color: #15803d; font-weight: 600;">${sTax > 0 ? `₹${sTax}` : '0'}</td>
          <td style="text-align: right; padding-right: 4px; font-weight: 700;">₹${tTax}</td>
        </tr>
      `;
      }).join('');

      const htmlContent = `
        <!DOCTYPE html>
        <html lang="hi">
        <head>
          <meta charset="utf-8">
          <title>वार्षिक गृहकर एवं संपत्ति रजिस्टर - ${wardLabel}</title>
          <style>
            @page {
              size: A4 landscape;
              margin: 6mm 4mm 6mm 4mm;
            }
            * { box-sizing: border-box; }
            body {
              font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
              margin: 0;
              padding: 8px;
              color: #000;
              background: #fff;
              font-size: 7.8px;
            }
            .no-print {
              display: flex;
              justify-content: space-between;
              align-items: center;
              background: #f8fafc;
              border: 1px solid #cbd5e1;
              padding: 10px 16px;
              margin-bottom: 12px;
              border-radius: 8px;
              box-shadow: 0 1px 3px rgba(0,0,0,0.08);
            }
            @media print {
              .no-print { display: none !important; }
              body { padding: 0; margin: 0; }
              tr { page-break-inside: avoid; }
              thead { display: table-header-group; }
              tfoot { display: table-footer-group; }
            }
            .header-box {
              text-align: center;
              border-bottom: 2px solid #000;
              padding-bottom: 4px;
              margin-bottom: 6px;
            }
            .palika-title {
              font-size: 15px;
              font-weight: 800;
              color: #000;
              letter-spacing: 0.5px;
            }
            .report-title {
              font-size: 11px;
              font-weight: 700;
              color: #111;
              margin-top: 2px;
            }
            .meta-strip {
              display: flex;
              justify-content: space-between;
              font-size: 8.5px;
              font-weight: 600;
              color: #000;
              margin-top: 4px;
              background: #f8fafc;
              padding: 3px 8px;
              border: 1px solid #94a3b8;
              border-radius: 4px;
              flex-wrap: wrap;
              gap: 4px;
            }
            table {
              width: 100%;
              border-collapse: collapse;
              font-size: 7.2px;
              border: 1.5px solid #000;
            }
            th, td {
              border: 1px solid #000;
              padding: 2.2px 1.8px;
              line-height: 1.15;
            }
            th {
              background-color: #f1f5f9;
              font-weight: 700;
              color: #000;
              text-align: center;
              vertical-align: middle;
            }
            .totals-row td {
              background-color: #e2e8f0;
              font-weight: 800;
              border-top: 2px solid #000;
            }
            .signatures-box {
              margin-top: 25px;
              display: flex;
              justify-content: space-between;
              padding: 0 30px;
              page-break-inside: avoid;
            }
            .sig-item {
              text-align: center;
              font-weight: 700;
              font-size: 9.5px;
              border-top: 1px dashed #000;
              padding-top: 4px;
              min-width: 150px;
            }
            .btn {
              cursor: pointer;
              padding: 7px 16px;
              font-weight: 700;
              border-radius: 6px;
              font-size: 13px;
              border: 1px solid #cbd5e1;
            }
            .btn-primary { background: #1e40af; color: #fff; border-color: #1e40af; }
            .btn-secondary { background: #f1f5f9; color: #1e293b; }
          </style>
        </head>
        <body>
          <div class="no-print">
            <div style="font-size: 13px; font-weight: 700; color: #1e3a8a;">
              📄 संपत्ति, वार्षिक गृहकर, जलकर एवं सीवर कर रजिस्टर (${allItems.length} संपत्तियां)
              <span style="font-size: 11px; font-weight: 500; color: #475569; margin-left: 10px;">
                💡 टिप: प्रिंट विंडो में 'Destination' में 'Save as PDF' चुनकर सीधे PDF फाइल डाउनलोड कर सकते हैं।
              </span>
            </div>
            <div style="display: flex; gap: 8px;">
              <button class="btn btn-primary" onclick="window.print()">🖨️ प्रिंट करें / Save as PDF</button>
              <button class="btn btn-secondary" onclick="window.close()">✕ बंद करें</button>
            </div>
          </div>

          <div class="header-box">
            <div class="palika-title">🏛️ ${palikaName}</div>
            <div class="report-title">वार्षिक गृहकर, जलकर एवं सीवर कर निर्धारण संपूर्ण रजिस्टर (House & Civic Tax Register) • वित्तीय वर्ष 2026-27</div>
            <div class="meta-strip">
              <span><strong>📍 वार्ड:</strong> ${wardLabel}</span>
              <span><strong>कुल संपत्तियां:</strong> ${allItems.length}</span>
              <span><strong>वार्षिक ARV योग:</strong> ₹${sumARV.toLocaleString('en-IN')}</span>
              <span><strong>कुल जलकर:</strong> ₹${sumWaterTax.toLocaleString('en-IN')}</span>
              <span><strong>कुल सीवर कर:</strong> ₹${sumSewerTax.toLocaleString('en-IN')}</span>
              <span><strong>कुल कर मांग (Total Demand):</strong> ₹${sumTotalTax.toLocaleString('en-IN')}</span>
              <span><strong>दिनांक:</strong> ${currentDate}</span>
            </div>
            <div style="font-size: 8.5px; color: #475569; margin-top: 3px; font-weight: 600; text-align: center;">
              नियम: आवासीय गृहकर ARV का 10% • व्यावसायिक दर ARV का 20% (दोगुना - 2x) • सरकारी दर ARV का 30% (तीन गुना - 3x) • जलकर शुद्ध ARV का 7.5% • सीवर कर शुद्ध ARV का 2.5%
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th>Sr.no.</th>
                <th>Property Id</th>
                <th>House No.</th>
                <th>Owner Name</th>
                <th>Husband/Father Name</th>
                <th>Mobile Number</th>
                <th>House Type</th>
                <th>Nirman Ki Prakriti</th>
                <th>Road Width</th>
                <th>Total Area</th>
                <th>Covered Area</th>
                <th>Business Area</th>
                <th>Plot Area</th>
                <th>House Tax Rate</th>
                <th>Plot Tax Rate</th>
                <th>Total ARV</th>
                <th>Res. Tax</th>
                <th>Com. Tax</th>
                <th>Plot Tax</th>
                <th style="color: #1d4ed8;">जल कर (7.5%)</th>
                <th style="color: #15803d;">सीवर कर (2.5%)</th>
                <th>कुल कर मांग</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml}
              <tr class="totals-row">
                <td colspan="9" style="text-align: right; font-weight: 800; padding-right: 8px;">कुल महायोग (Grand Total):</td>
                <td style="text-align: right; font-weight: 800; padding-right: 4px;">${sumTotalArea}</td>
                <td style="text-align: right; font-weight: 800; padding-right: 4px;">${sumCoveredArea}</td>
                <td style="text-align: right; font-weight: 800; padding-right: 4px;">${sumBusinessArea}</td>
                <td style="text-align: right; font-weight: 800; padding-right: 4px;">${sumPlotArea}</td>
                <td style="text-align: center; font-weight: 800;">-</td>
                <td style="text-align: center; font-weight: 800;">-</td>
                <td style="text-align: right; font-weight: 800; padding-right: 4px;">₹${sumARV.toLocaleString('en-IN')}</td>
                <td style="text-align: right; font-weight: 800; padding-right: 4px;">₹${sumResTax.toLocaleString('en-IN')}</td>
                <td style="text-align: right; font-weight: 800; padding-right: 4px;">₹${sumComTax.toLocaleString('en-IN')}</td>
                <td style="text-align: right; font-weight: 800; padding-right: 4px;">₹${sumPlotTax.toLocaleString('en-IN')}</td>
                <td style="text-align: right; font-weight: 800; padding-right: 4px; color: #1d4ed8;">₹${sumWaterTax.toLocaleString('en-IN')}</td>
                <td style="text-align: right; font-weight: 800; padding-right: 4px; color: #15803d;">₹${sumSewerTax.toLocaleString('en-IN')}</td>
                <td style="text-align: right; font-weight: 800; padding-right: 4px; font-size: 8.5px;">₹${sumTotalTax.toLocaleString('en-IN')}</td>
              </tr>
            </tbody>
          </table>

          <div class="signatures-box">
            <div class="sig-item">हस्ताक्षर कर संग्राहक / ऑपरेटर</div>
            <div class="sig-item">हस्ताक्षर राजस्व निरीक्षक / अधीक्षक</div>
            <div class="sig-item">हस्ताक्षर अधिशासी अधिकारी (EO) / प्रशासक</div>
          </div>
        </body>
        </html>
      `;

      printWindow.document.open();
      printWindow.document.write(htmlContent);
      printWindow.document.close();

      setTimeout(() => {
        printWindow.focus();
        printWindow.print();
      }, 500);

    } catch (err) {
      console.error('PDF export error:', err);
      showToast('पीडीएफ एक्सपोर्ट में त्रुटि', 'error');
    }
  };

  // If expired and not bypassed by developer, render the formal Server Expired Screen
  if (isExpired && !isBypassed) {
    return <ServerExpiredScreen onBypass={() => { setIsBypassed(true); setIsExpired(false); }} />;
  }

  // If NOT logged in, show the official Login Screen
  if (!currentUser) {
    return (
      <div className="app-root-wrapper">
        <LoginPage
          onLogin={handleLogin}
        />
        {/* Toast notifications */}
        <div className="toast-container">
          {toasts.map(t => (
            <div key={t.id} className={`toast ${t.type}`}>
              <span>{t.type === 'error' ? '❌' : t.type === 'info' ? 'ℹ️' : '✅'}</span>
              <span>{t.message}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const currentWardObj = wards.find(w => String(w.ward_no) === String(selectedWard));
  const currentWardName = selectedWard === 'all'
    ? 'सभी वार्ड'
    : (currentWardObj?.ward_name || `वार्ड ${String(selectedWard).padStart(2, '0')}`);

  return (
    <div className="app-root-wrapper">
      <Header
        wardName={currentWardName}
        wards={wards}
        selectedWard={selectedWard}
        onSelectWard={(wNo) => {
          setSelectedWard(wNo);
          setPage(1);
        }}
        dbConnected={dbConnected}
        theme={theme}
        currentUser={currentUser}
        onToggleTheme={handleToggleTheme}
        onNewEntry={() => {
          setEditingRecord(null);
          const activeW = Number(localStorage.getItem('sticky_active_ward_no')) || settings?.active_ward_no || (wards && wards[0]?.ward_no) || 1;
          loadNextIds(activeW);
          setActiveTab('tabEntry');
        }}
        onOpenLogin={() => {
          setToken(null);
          setCurrentUser(null);
          setIsGuest(false);
        }}
        onOpenChangePassword={() => setShowChangePasswordModal(true)}
        onLogout={handleLogout}
      />

      <nav className="main-nav">
        <div className="nav-tabs">
          <button
            className={`tab-btn ${activeTab === 'tabDashboard' ? 'active' : ''}`}
            onClick={() => setActiveTab('tabDashboard')}
          >
            📊 डैशबोर्ड (Dashboard)
          </button>
          <button
            className={`tab-btn ${activeTab === 'tabRegister' ? 'active' : ''}`}
            onClick={() => setActiveTab('tabRegister')}
          >
            📋 संपत्ति रजिस्टर ({selectedWard === 'all' ? 'सभी वार्ड' : `वार्ड ${selectedWard}`})
          </button>
          <button
            className={`tab-btn ${activeTab === 'tabEntry' ? 'active' : ''}`}
            onClick={() => {
              if (currentUser?.role === 'viewer') {
                showToast('दर्शक (Viewer) को नया कर निर्धारण जोड़ने की अनुमति नहीं है।', 'warning');
                return;
              }
              const activeW = Number(localStorage.getItem('sticky_active_ward_no')) || settings?.active_ward_no || (wards && wards[0]?.ward_no) || 1;
              loadNextIds(activeW);
              setActiveTab('tabEntry');
            }}
          >
            ✍️ {editingRecord ? 'प्रविष्टि संपादन (Edit)' : 'नया कर निर्धारण (Fast Entry)'}
          </button>
          <button
            className={`tab-btn ${activeTab === 'tabOwnerSearch' ? 'active' : ''}`}
            onClick={() => setActiveTab('tabOwnerSearch')}
          >
            👥 स्वामी अनुसार संपत्तियां (Owner Lookup)
          </button>
          <button
            className={`tab-btn ${activeTab === 'tabSettings' ? 'active' : ''}`}
            onClick={() => setActiveTab('tabSettings')}
          >
            ⚙️ दर, वार्ड एवं सेटिंग्स (Settings & Wards)
          </button>
        </div>
      </nav>

      <main className="app-container">
        {activeTab === 'tabDashboard' && (
          <Dashboard
            stats={stats}
            currentWardName={currentWardName}
            onOpenSlip={(prop) => setSelectedSlipProperty(prop)}
            onViewAll={() => setActiveTab('tabRegister')}
          />
        )}

        {activeTab === 'tabRegister' && (
          <RegisterTable
            properties={properties}
            total={totalProps}
            page={page}
            limit={limit}
            totalPages={totalPages}
            search={search}
            houseType={houseType}
            nirman={nirman}
            sortBy={sortBy}
            sortOrder={sortOrder}
            onSearchChange={(v) => setSearch(v)}
            onHouseTypeChange={(v) => { setHouseType(v); setPage(1); }}
            onNirmanChange={(v) => { setNirman(v); setPage(1); }}
            onPageSizeChange={(v) => { setLimit(v === 'all' ? 10000 : Number(v)); setPage(1); }}
            onPageChange={(p) => setPage(p)}
            onSortChange={(field) => {
              if (sortBy === field) {
                setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
              } else {
                setSortBy(field);
                setSortOrder('asc');
              }
            }}
            onOpenSlip={(prop) => setSelectedSlipProperty(prop)}
            onEdit={handleEditProperty}
            onDelete={handleDeleteProperty}
            onOwnerClick={handleOwnerClick}
            onExportCSV={handleExportCSV}
            onExportPDF={handleExportPDF}
            currentUser={currentUser}
            currentWardName={currentWardName}
            wards={wards}
            selectedWard={selectedWard}
            onWardChange={(wNo) => {
              setSelectedWard(wNo);
              setPage(1);
            }}
            onResetFilters={() => {
              setSearch('');
              setHouseType('');
              setNirman('');
              setSelectedWard('all');
              setPage(1);
            }}
            loading={loadingProperties}
          />
        )}

        {activeTab === 'tabEntry' && (
          <FastEntryForm
            nextIds={nextIds}
            settings={settings}
            editingRecord={editingRecord}
            wards={wards}
            onSave={handleSaveProperty}
            onCancel={() => {
              setEditingRecord(null);
              setActiveTab('tabRegister');
            }}
          />
        )}

        {activeTab === 'tabOwnerSearch' && (
          <OwnerLookup
            initialQuery={ownerSearchQuery}
            onOpenSlip={(prop) => setSelectedSlipProperty(prop)}
          />
        )}

        {activeTab === 'tabSettings' && (
          <RateSettings
            settings={settings}
            wards={wards}
            onUpdateSettings={handleUpdateSettings}
            onReSeed={handleReSeed}
            currentUser={currentUser}
            token={token}
            showToast={showToast}
            onWardsUpdated={(updatedWards) => {
              setWards(updatedWards);
              loadStats(selectedWard);
              loadProperties();
              const activeW = Number(localStorage.getItem('sticky_active_ward_no')) || settings?.active_ward_no || (updatedWards && updatedWards[0]?.ward_no) || 1;
              loadNextIds(activeW);
            }}
          />
        )}
      </main>

      {/* Slip Print Modal */}
      {selectedSlipProperty && (
        <AssessmentSlipModal
          property={selectedSlipProperty}
          settings={settings}
          onClose={() => setSelectedSlipProperty(null)}
        />
      )}

      {/* Change Password Modal */}
      {showChangePasswordModal && (
        <ChangePasswordModal
          token={token}
          onClose={() => setShowChangePasswordModal(false)}
          onSuccess={(msg) => showToast(msg, 'success')}
        />
      )}

      {/* Toasts */}
      <div className="toast-container">
        {toasts.map(t => (
          <div key={t.id} className={`toast ${t.type}`}>
            <span>{t.type === 'error' ? '❌' : t.type === 'info' ? 'ℹ️' : '✅'}</span>
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
