import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { 
  X, 
  Settings, 
  BatteryCharging, 
  HardDrive, 
  Trash2, 
  DownloadCloud, 
  CheckCircle2,
  Sliders,
  Bell,
  Loader2
} from 'lucide-react';
import {
  clearOfflinePack,
  downloadOfflinePack,
  getOfflineCacheStats,
  type OfflinePackMeta,
  type OfflineProgress
} from '../../utils/offlinePack';


interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ isOpen, onClose }) => {
  const { user, logout } = useAuth();
  const [deleteError, setDeleteError] = useState('');
  const [distanceUnit, setDistanceUnit] = useState<'km' | 'mi'>(() => {
    return (localStorage.getItem('campermap_setting_unit') as any) || 'km';
  });
  const [windAlertEnabled, setWindAlertEnabled] = useState<boolean>(() => {
    return localStorage.getItem('campermap_setting_wind_alert') !== 'false';
  });
  const [ecoMode, setEcoMode] = useState<boolean>(() => {
    return localStorage.getItem('campermap_setting_eco_mode') === 'true';
  });
  const [cachedTilesCount, setCachedTilesCount] = useState(0);
  const [cachedImagesCount, setCachedImagesCount] = useState(0);
  const [offlineMeta, setOfflineMeta] = useState<OfflinePackMeta | null>(null);
  const [offlineProgress, setOfflineProgress] = useState<OfflineProgress | null>(null);
  const [isDownloadingOffline, setIsDownloadingOffline] = useState(false);
  const [offlineError, setOfflineError] = useState('');
  const [cacheCleared, setCacheCleared] = useState(false);
  const [precacheSuccess, setPrecacheSuccess] = useState(false);
  const [reminderEnabled, setReminderEnabled] = useState(() => localStorage.getItem('campermap_reminder_enabled') === 'true');
  const [reminderTime, setReminderTime] = useState(() => localStorage.getItem('campermap_reminder_time') || '18:00');
  const [reminderMessage, setReminderMessage] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    void getOfflineCacheStats().then((stats) => {
      if (!active) return;
      setCachedTilesCount(stats.tilesCount);
      setCachedImagesCount(stats.imagesCount);
      setOfflineMeta(stats.meta);
    });
    return () => {
      active = false;
    };
  }, [isOpen]);

  useEffect(() => {
    localStorage.setItem('campermap_setting_unit', distanceUnit);
  }, [distanceUnit]);

  useEffect(() => {
    localStorage.setItem('campermap_setting_wind_alert', String(windAlertEnabled));
  }, [windAlertEnabled]);

  useEffect(() => {
    localStorage.setItem('campermap_setting_eco_mode', String(ecoMode));
  }, [ecoMode]);

  if (!isOpen) return null;

  const handleClearCache = async () => {
    setOfflineError('');
    setPrecacheSuccess(false);
    setOfflineProgress(null);
    try {
      await clearOfflinePack();
      setCachedTilesCount(0);
      setCachedImagesCount(0);
      setOfflineMeta(null);
      setCacheCleared(true);
      setTimeout(() => setCacheCleared(false), 3000);
    } catch (error) {
      setOfflineError(error instanceof Error ? error.message : 'Impossible de vider le cache hors-ligne.');
    }
  };

  const handlePrecacheAll = async () => {
    if (isDownloadingOffline) return;
    setOfflineError('');
    setPrecacheSuccess(false);
    setIsDownloadingOffline(true);
    try {
      const meta = await downloadOfflinePack((progress) => {
        setOfflineProgress(progress);
      });
      const stats = await getOfflineCacheStats();
      setCachedTilesCount(stats.tilesCount);
      setCachedImagesCount(stats.imagesCount);
      setOfflineMeta(meta);
      setPrecacheSuccess(true);
      setTimeout(() => setPrecacheSuccess(false), 5000);
    } catch (error) {
      setOfflineError(error instanceof Error ? error.message : 'Échec du téléchargement hors-ligne.');
    } finally {
      setIsDownloadingOffline(false);
    }
  };

  const saveReminder = async (enabled: boolean, time = reminderTime) => {
    setReminderMessage('');
    if (!Capacitor.isNativePlatform()) {
      setReminderMessage('Les rappels sont disponibles dans l’application Android.');
      return;
    }
    try {
      if (!enabled) {
        await LocalNotifications.cancel({ notifications: [{ id: 7401 }] });
        localStorage.setItem('campermap_reminder_enabled', 'false');
        setReminderEnabled(false);
        return;
      }
      const permissions = await LocalNotifications.checkPermissions();
      const permission = permissions.display === 'granted' ? permissions : await LocalNotifications.requestPermissions();
      if (permission.display !== 'granted') {
        setReminderEnabled(false);
        setReminderMessage('Autorise les notifications dans Android pour activer le rappel.');
        return;
      }
      const [hour, minute] = time.split(':').map(Number);
      await LocalNotifications.cancel({ notifications: [{ id: 7401 }] });
      await LocalNotifications.schedule({ notifications: [{
        id: 7401,
        title: 'CamperMap TN',
        body: 'Une sortie ou un bivouac en Tunisie bientôt ? Prépare ton aventure avec CamperMap TN.',
        schedule: { on: { hour, minute }, every: 'day', allowWhileIdle: true },
        extra: { type: 'daily-reminder' }
      }] });
      localStorage.setItem('campermap_reminder_enabled', 'true');
      localStorage.setItem('campermap_reminder_time', time);
      setReminderEnabled(true);
      setReminderMessage(`Rappel quotidien programmé à ${time}.`);
    } catch (error) {
      setReminderMessage(error instanceof Error ? error.message : 'Impossible de programmer le rappel.');
    }
  };

  const handleDeleteAccount = async () => {
    if (!window.confirm('Supprimer définitivement votre compte et les données associées ? Cette action est irréversible.')) return;
    setDeleteError('');
    try {
      await (await import('../../services/apiClient')).api.deleteAccount();
      logout();
      onClose();
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : 'La suppression a échoué.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div 
        className="fixed inset-0 bg-black/80 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="relative w-full max-w-lg bg-stone-900 border border-stone-700 rounded-2xl p-6 z-50 text-stone-100 shadow-2xl max-h-[90vh] overflow-y-auto">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-stone-800 mb-5">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-stone-800 flex items-center justify-center text-amber-400 shadow-md">
              <Settings className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-stone-100">Paramètres de l'Application</h2>
              <p className="text-xs text-stone-400">Personnalisez votre expérience d'exploration outdoor</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2.5 rounded-lg bg-stone-800 text-stone-400 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-6 text-xs">

          {/* Section Unités */}
          <div className="bg-stone-950 p-4 rounded-xl border border-stone-800 space-y-3">
            <h3 className="font-bold text-stone-200 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
              <Sliders className="w-4 h-4 text-amber-400" />
              <span>Unités de Mesure & Navigation</span>
            </h3>
            <div className="flex items-center justify-between">
              <div>
                <div className="font-semibold text-stone-200">Distances & Vitesses</div>
                <div className="text-[11px] text-stone-400">Kilomètres (km/h) ou Miles terrestres (mph)</div>
              </div>
              <div className="flex flex-wrap bg-stone-900 p-1 rounded-xl border border-stone-700">
                <button
                  type="button"
                  onClick={() => setDistanceUnit('km')}
                  className={`px-3 py-1 rounded-lg font-bold text-xs transition-all ${
                    distanceUnit === 'km' ? 'bg-amber-500 text-stone-950 shadow' : 'text-stone-400 hover:text-white'
                  }`}
                >
                  Km / Mètres
                </button>
                <button
                  type="button"
                  onClick={() => setDistanceUnit('mi')}
                  className={`px-3 py-1 rounded-lg font-bold text-xs transition-all ${
                    distanceUnit === 'mi' ? 'bg-amber-500 text-stone-950 shadow' : 'text-stone-400 hover:text-white'
                  }`}
                >
                  Miles / Feet
                </button>
              </div>
            </div>
          </div>

          {/* Section Sécurité & Alertes */}
          <div className="bg-stone-950 p-4 rounded-xl border border-stone-800 space-y-3">
            <h3 className="font-bold text-stone-200 text-[11px]">Rappel quotidien</h3>
            <p className="text-[11px] text-stone-400">Choisis si CamperMap TN te rappelle chaque jour de préparer une sortie.</p>
            <div className="flex items-center gap-3">
              <input aria-label="Heure du rappel" type="time" value={reminderTime} onChange={(event) => setReminderTime(event.target.value)} className="bg-stone-900 border border-stone-700 rounded-lg px-3 py-2 text-sm" />
              <button type="button" onClick={() => void saveReminder(!reminderEnabled)} className={`px-3 py-2 rounded-lg text-xs font-semibold ${reminderEnabled ? 'bg-emerald-700 text-white' : 'bg-stone-800 text-stone-200'}`}>{reminderEnabled ? 'Désactiver' : 'Activer'}</button>
            </div>
            {reminderMessage && <p role="status" className="text-[11px] text-amber-300">{reminderMessage}</p>}
          </div>

          {/* Section Sécurité & Alertes */}
          <div className="bg-stone-950 p-4 rounded-xl border border-stone-800 space-y-3">
            <h3 className="font-bold text-stone-200 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
              <Bell className="w-4 h-4 text-emerald-400" />
              <span>Alertes Météo & Sécurité Bivouac</span>
            </h3>
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="font-semibold text-stone-200">Alerte Rafales de Vent Fort (&gt; 45 km/h)</div>
                <div className="text-[11px] text-stone-400">

                  Affiche un avertissement rouge pour éviter d'implanter la tente sur des crêtes exposées
                </div>
              </div>
              <label className="relative inline-flex items-center cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={windAlertEnabled}
                  onChange={(e) => setWindAlertEnabled(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-stone-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-500"></div>
              </label>
            </div>
          </div>

          {/* Section Éco-Batterie Randonnée */}
          <div className="bg-stone-950 p-4 rounded-xl border border-stone-800 space-y-3">
            <h3 className="font-bold text-stone-200 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
              <BatteryCharging className="w-4 h-4 text-cyan-400" />
              <span>Mode Économie de Batterie (Trek & Sahara)</span>
            </h3>
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="font-semibold text-stone-200">Mode Éco-Rando</div>
                <div className="text-[11px] text-stone-400">
                  Désactive les animations lourdes et réduit la fréquence GPS pour préserver la batterie du smartphone
                </div>
              </div>
              <label className="relative inline-flex items-center cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={ecoMode}
                  onChange={(e) => setEcoMode(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-stone-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-cyan-500"></div>
              </label>
            </div>
          </div>

          {/* Section Stockage & Cache Hors-ligne */}
          <div className="bg-stone-950 p-4 rounded-xl border border-stone-800 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-bold text-stone-200 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                <HardDrive className="w-4 h-4 text-orange-400" />
                <span>Stockage Local & Cartes Hors-Ligne</span>
              </h3>
              {offlineMeta && (
                <span className="px-2 py-0.5 rounded-full bg-emerald-950 border border-emerald-700 text-[10px] font-bold text-emerald-300">
                  Hors-ligne prêt
                </span>
              )}
            </div>
            <p className="text-[11px] text-stone-400">
              Actuellement <span className="font-bold text-amber-400">{cachedTilesCount} tuiles</span> et{' '}
              <span className="font-bold text-amber-400">{cachedImagesCount} photos</span> sont enregistrées sur votre appareil pour consultation sans réseau.
              {offlineMeta && (
                <span className="block mt-1 text-stone-500">
                  Dernier téléchargement : {new Date(offlineMeta.downloadedAt).toLocaleDateString('fr-FR')} ({offlineMeta.spotsCount} spots).
                </span>
              )}
            </p>

            {isDownloadingOffline && offlineProgress && (
              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between text-[11px] text-stone-300">
                  <span>{offlineProgress.label}</span>
                  <span className="font-mono text-amber-400">{offlineProgress.percent}%</span>
                </div>
                <div className="w-full h-2 bg-stone-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 transition-all duration-200"
                    style={{ width: `${offlineProgress.percent}%` }}
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => void handlePrecacheAll()}
                disabled={isDownloadingOffline}
                className="p-2.5 rounded-xl bg-stone-900 border border-stone-700 hover:border-emerald-500 disabled:opacity-60 text-emerald-300 font-semibold flex items-center justify-center gap-2 transition-all"
              >
                {isDownloadingOffline ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <DownloadCloud className="w-4 h-4" />
                )}
                <span>
                  {isDownloadingOffline
                    ? 'Téléchargement…'
                    : offlineMeta
                      ? 'Mettre à jour le pack hors-ligne'
                      : 'Télécharger pour hors-ligne'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => void handleClearCache()}
                disabled={isDownloadingOffline}
                className="p-2.5 rounded-xl bg-stone-900 border border-stone-700 hover:border-red-500 disabled:opacity-60 text-red-300 font-semibold flex items-center justify-center gap-2 transition-all"
              >
                <Trash2 className="w-4 h-4" />
                <span>Vider le cache hors-ligne</span>
              </button>
            </div>

            {offlineError && (
              <div role="alert" className="p-2 rounded-lg bg-red-950 border border-red-800 text-[11px] text-red-300">
                {offlineError}
              </div>
            )}

            {precacheSuccess && offlineMeta && (
              <div className="p-2 rounded-lg bg-emerald-950 border border-emerald-800 text-[11px] text-emerald-300 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>
                  Pack hors-ligne enregistré : {offlineMeta.spotsCount} spots, {offlineMeta.tilesCount} tuiles et {offlineMeta.imagesCount} photos.
                </span>
              </div>
            )}

            {cacheCleared && (
              <div className="p-2 rounded-lg bg-red-950 border border-red-800 text-[11px] text-red-300 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Cache local vidé avec succès.</span>
              </div>
            )}
          </div>

          {user && (
            <div className="bg-red-950/30 p-4 rounded-xl border border-red-900/70 space-y-2">
              <h3 className="font-bold text-red-300 text-xs">Suppression du compte</h3>
              <p className="text-[11px] text-stone-400">Supprime votre compte CamperMap TN et ses données associées.</p>
              {deleteError && <p role="alert" className="text-xs text-red-300">{deleteError}</p>}
              <button type="button" onClick={handleDeleteAccount} className="px-3 py-2 rounded-lg bg-red-700 hover:bg-red-600 text-white font-semibold text-xs">Supprimer mon compte</button>
            </div>
          )}

        </div>

        {/* Footer */}
        <div className="mt-6 pt-4 border-t border-stone-800 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="py-2.5 px-6 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs shadow-md transition-all"
          >
            Enregistrer & Fermer
          </button>
        </div>

      </div>
    </div>
  );
};
