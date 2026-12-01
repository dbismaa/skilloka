import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  fetchConversations,
  fetchConversationDetail,
  sendMessage,
} from '../../api/chat';
import {
  ChatIcon,
  SendIcon,
  SearchIcon,
  CheckIcon,
  ReceiptIcon,
} from '../common/Icons';
import { PaperclipIcon, XIcon, LockIcon, PhoneIcon, ClipboardIcon, CalendarIcon, HeartIcon, ExternalLinkIcon, ChevronRightIcon, ArrowLeftIcon, PlusIcon } from '../common/Icons';
import { PhotoPreviewModal } from '../common/PhotoPreviewModal';
import { useRealtime } from '../../lib/realtime';
import { formatRupiah, serviceModeLabels } from '../../messages';

export const ChatPage = ({ onNavigate, initialConversationId = null }) => {
  const { user, isProvider } = useAuth();
  const toast = useToast();

  const [conversations, setConversations] = useState([]);
  const [selectedConvId, setSelectedConvId] = useState(initialConversationId);
  const [activeConversation, setActiveConversation] = useState(null);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [messageInput, setMessageInput] = useState('');
  const [sending, setSending] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [attachment, setAttachment] = useState(null); // { file, url }
  const [photoPreview, setPhotoPreview] = useState(null);
  const fileInputRef = useRef(null);

  const messageListRef = useRef(null);

  // Hanya daftar pesan yang digulir; halaman sendiri tidak ikut bergeser
  const scrollToBottom = () => {
    const el = messageListRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  };

  const loadConversations = useCallback(async () => {
    try {
      const data = await fetchConversations();
      setConversations(data);
      if (!selectedConvId && data.length > 0 && window.innerWidth >= 1024) {
        setSelectedConvId(data[0].id);
      }
    } catch (err) {
      toast.error('Gagal memuat percakapan');
    } finally {
      setLoadingList(false);
    }
  }, [selectedConvId, toast]);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  const loadConversationDetail = useCallback(async (id, silent = false) => {
    if (!id) return;
    if (!silent) setLoadingDetail(true);
    try {
      const detail = await fetchConversationDetail(id);
      setActiveConversation(detail);
      setConversations((prev) =>
        prev.map((c) => (c.id === id ? { ...c, unread_count: 0 } : c))
      );
    } catch (err) {
      if (!silent) toast.error('Gagal memuat pesan percakapan');
    } finally {
      if (!silent) setLoadingDetail(false);
    }
  }, [toast]);

  useEffect(() => {
    if (selectedConvId) {
      loadConversationDetail(selectedConvId);
    } else {
      setActiveConversation(null);
    }
  }, [selectedConvId, loadConversationDetail]);

  // Pesan baru datang seketika lewat SSE. Polling tetap ada sebagai cadangan: jarang bila SSE aktif,
  // lebih sering bila tidak (mis. di hosting serverless), dan berhenti saat tab tidak sedang dilihat.
  const syncRef = useRef(() => {});
  const live = useRealtime('message', () => syncRef.current(), Boolean(user));

  useEffect(() => {
    let busy = false;
    const tick = async () => {
      if (busy || document.hidden) return;
      busy = true;
      try {
        if (selectedConvId) await loadConversationDetail(selectedConvId, true);
        const list = await fetchConversations();
        setConversations(list.map((c) => (c.id === selectedConvId ? { ...c, unread_count: 0 } : c)));
      } catch {
        // gangguan jaringan sesaat: coba lagi pada putaran berikutnya
      } finally {
        busy = false;
      }
    };
    syncRef.current = tick;
    const interval = setInterval(tick, live ? 45000 : 5000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [selectedConvId, loadConversationDetail, live]);

  const clearAttachment = () => {
    if (attachment) URL.revokeObjectURL(attachment.url);
    setAttachment(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handlePickFile = (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      toast.error('Lampiran harus berupa gambar JPEG, PNG, atau WEBP.');
      e.target.value = '';
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Ukuran foto maksimal 5 MB.');
      e.target.value = '';
      return;
    }
    if (attachment) URL.revokeObjectURL(attachment.url);
    setAttachment({ file, url: URL.createObjectURL(file) });
  };

  // Gulir ke bawah hanya saat ada pesan baru atau percakapan berganti (bukan setiap sinkronisasi)
  const messageCount = activeConversation?.messages?.length || 0;
  useEffect(() => {
    scrollToBottom();
  }, [activeConversation?.id, messageCount]);

  const handleSendMessage = async (e) => {
    e.preventDefault();
    const text = messageInput.trim();
    if ((!text && !attachment) || !selectedConvId || sending) return;

    setSending(true);
    try {
      const newMsg = await sendMessage(selectedConvId, { body: text, file: attachment ? attachment.file : null });
      setMessageInput('');
      clearAttachment();
      setActiveConversation((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          messages: [...prev.messages, newMsg],
        };
      });
      setConversations((prev) =>
        prev.map((c) => {
          if (c.id === selectedConvId) {
            return {
              ...c,
              last_message: {
                id: newMsg.id,
                sender_id: newMsg.sender_id,
                body: newMsg.body || 'Mengirim foto',
                created_at: newMsg.created_at,
              },
            };
          }
          return c;
        })
      );
    } catch (err) {
      toast.error(err.message || 'Gagal mengirim pesan.');
    } finally {
      setSending(false);
    }
  };

  const filteredConversations = conversations.filter((c) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      c.service_title.toLowerCase().includes(q) ||
      c.other_party.name.toLowerCase().includes(q) ||
      (c.last_message?.body && c.last_message.body.toLowerCase().includes(q))
    );
  });

  const formatTime = (isoString) => {
    if (!isoString) return '';
    try {
      const d = new Date(isoString);
      return d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
    } catch (e) {
      return '';
    }
  };

  const formatDateLabel = (isoString) => {
    if (!isoString) return '';
    try {
      const d = new Date(isoString);
      return d.toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
    } catch (e) {
      return '';
    }
  };

  // Pintasan di panel kiri menyesuaikan peran: pelanggan memantau permintaan/pesanan, mitra mengelola pekerjaan
  const shortcuts = isProvider
    ? [
        { label: 'Permintaan Masuk', path: '/mitra/permintaan-langsung', icon: ClipboardIcon },
        { label: 'Pesanan', path: '/mitra/pesanan', icon: ReceiptIcon },
        { label: 'Jadwal & Libur', path: '/mitra/jadwal', icon: CalendarIcon },
      ]
    : [
        { label: 'Permintaan Saya', path: '/permintaan', icon: ClipboardIcon },
        { label: 'Pesanan Saya', path: '/pesanan', icon: ReceiptIcon },
        { label: 'Layanan Tersimpan', path: '/favorit', icon: HeartIcon },
      ];
  const go = (path) => () => onNavigate && onNavigate(path);
  const initial = (name) => (name || '?').trim().charAt(0).toUpperCase();
  const conv = activeConversation;

  // Panel bersudut besar dengan semburat hijau di bagian bawah (mengikuti model rujukan, dalam warna tema)
  const panel = 'rounded-[28px] bg-gradient-to-b from-sage-pastel/70 from-55% to-sage-bar/45 min-h-0';

  return (
    <div className="flex flex-col gap-4">
      <h1 className="sr-only">Pesan</h1>

      <div className="grid grid-cols-1 lg:grid-cols-[19rem_minmax(0,1fr)] gap-4 h-[calc(100vh-11rem)] min-h-[540px] max-h-[860px]">
        {/* ---------- Panel kiri: pintasan, daftar percakapan, kartu akun ---------- */}
        <aside className={`${panel} p-3.5 flex-col gap-4 ${selectedConvId ? 'hidden lg:flex' : 'flex'}`} aria-label="Daftar percakapan">
          {!isProvider && (
            <button
              type="button"
              onClick={go('/jasa')}
              className="w-full min-h-[44px] rounded-2xl bg-white hover:bg-cream text-sm font-semibold text-forest-dark flex items-center justify-center gap-2 shadow-soft transition-colors"
            >
              <PlusIcon className="w-4 h-4" />
              Tanya Jasa Baru
            </button>
          )}

          <nav className="flex flex-col gap-0.5" aria-label="Pintasan">
            <span className="px-2 pb-1 text-xs text-sage-muted">Menu</span>
            {shortcuts.map(({ label, path, icon: Icon }) => (
              <button
                key={path}
                type="button"
                onClick={go(path)}
                className="w-full flex items-center gap-2.5 px-2.5 min-h-[40px] rounded-xl text-sm font-medium text-forest-dark hover:bg-white/70 transition-colors text-left"
              >
                <Icon className="w-4 h-4 text-forest shrink-0" />
                {label}
              </button>
            ))}
          </nav>

          <div className="border-t border-sage-bar/40" />

          <div className="flex flex-col gap-2 min-h-0 flex-1">
            <div className="flex items-center justify-between px-2">
              <span className="text-xs text-sage-muted">Percakapan</span>
              <button type="button" onClick={loadConversations} className="text-xs font-semibold text-forest hover:underline">
                Segarkan
              </button>
            </div>
            <div className="relative">
              <SearchIcon className="w-4 h-4 text-sage-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                placeholder="Cari nama atau isi pesan"
                aria-label="Cari percakapan"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full min-h-[40px] pl-9 pr-3 text-sm bg-white/80 border border-transparent rounded-full focus:outline-none focus:border-forest placeholder:text-sage-muted/70"
              />
            </div>

            <div className="overflow-y-auto flex-1 -mx-1 px-1 flex flex-col gap-1">
              {loadingList ? (
                <p className="p-6 text-center text-xs text-sage-muted">Memuat percakapan...</p>
              ) : filteredConversations.length === 0 ? (
                <div className="p-6 text-center">
                  <ChatIcon className="w-7 h-7 text-sage-muted/50 mx-auto mb-2" />
                  <p className="text-sm font-semibold text-forest-dark">Belum ada percakapan</p>
                  <p className="text-xs text-sage-muted mt-1">
                    {isProvider ? 'Percakapan muncul saat pelanggan menghubungi Anda.' : 'Buka sebuah layanan lalu tekan "Tanya lewat Chat".'}
                  </p>
                </div>
              ) : (
                filteredConversations.map((c) => {
                  const isSelected = c.id === selectedConvId;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSelectedConvId(c.id)}
                      aria-current={isSelected ? 'true' : undefined}
                      className={`w-full flex items-center gap-2.5 p-2.5 rounded-2xl text-left transition-colors ${
                        isSelected ? 'bg-forest text-white shadow-soft' : 'text-forest-dark hover:bg-white/70'
                      }`}
                    >
                      <span
                        className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold shrink-0 ${
                          isSelected ? 'bg-white/20 text-white' : 'bg-white text-forest'
                        }`}
                      >
                        {initial(c.other_party.name)}
                      </span>
                      <span className="min-w-0 flex-1 flex flex-col">
                        <span className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold truncate">{c.other_party.name}</span>
                          <span className={`text-[10px] tabular-nums shrink-0 ${isSelected ? 'text-white/75' : 'text-sage-muted'}`}>
                            {formatTime(c.last_message_at)}
                          </span>
                        </span>
                        <span className="flex items-center justify-between gap-2">
                          <span className={`text-xs truncate ${isSelected ? 'text-white/80' : 'text-sage-muted'}`}>
                            {c.last_message ? c.last_message.body : c.service_title}
                          </span>
                          {c.unread_count > 0 && (
                            <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-forest text-white text-[10px] font-bold tabular-nums flex items-center justify-center shrink-0">
                              {c.unread_count}
                            </span>
                          )}
                        </span>
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {user && (
            <button
              type="button"
              onClick={go('/akun')}
              className="w-full flex items-center gap-2.5 p-2.5 rounded-2xl bg-white hover:bg-cream shadow-soft transition-colors text-left"
            >
              {user.photo_path ? (
                <img src={user.photo_path} alt="" className="w-9 h-9 rounded-full object-cover shrink-0" />
              ) : (
                <span className="w-9 h-9 rounded-full bg-forest text-white text-sm font-bold flex items-center justify-center shrink-0">{initial(user.full_name)}</span>
              )}
              <span className="min-w-0 flex-1 flex flex-col">
                <span className="text-sm font-semibold text-forest-dark truncate">{user.full_name}</span>
                <span className="text-[11px] text-sage-muted truncate">{user.email || user.phone}</span>
              </span>
              <ChevronRightIcon className="w-4 h-4 text-sage-muted shrink-0" />
            </button>
          )}
        </aside>

        {/* ---------- Panel kanan: isi percakapan ---------- */}
        <section className={`${panel} flex-col overflow-hidden ${!selectedConvId ? 'hidden lg:flex' : 'flex'}`} aria-label="Isi percakapan">
          {loadingDetail ? (
            <div className="flex-1 flex items-center justify-center text-sm text-sage-muted">Memuat isi pesan...</div>
          ) : !conv ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
              <span className="w-14 h-14 rounded-full bg-white flex items-center justify-center text-forest shadow-soft mb-3">
                <ChatIcon className="w-6 h-6" />
              </span>
              <p className="text-base font-semibold text-forest-dark">Pilih percakapan</p>
              <p className="text-sm text-sage-muted max-w-xs mt-1">Pilih percakapan dari daftar untuk membaca dan membalas pesan.</p>
            </div>
          ) : (
            <>
              <header className="px-4 sm:px-6 pt-4 pb-3 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedConvId(null)}
                  className="lg:hidden w-10 h-10 -ml-2 flex items-center justify-center rounded-full text-forest-dark hover:bg-white/70"
                  aria-label="Kembali ke daftar percakapan"
                >
                  <ArrowLeftIcon className="w-5 h-5" />
                </button>
                <span className="w-10 h-10 rounded-full bg-white text-forest text-sm font-bold flex items-center justify-center shrink-0 shadow-soft">
                  {initial(conv.other_party.name)}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-base font-semibold text-forest-dark truncate">{conv.other_party.name}</span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-white text-sage-muted font-semibold shrink-0">{conv.other_party.role_label}</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-sage-muted">
                    {conv.other_party.phone ? (
                      <>
                        <PhoneIcon className="w-3 h-3" />
                        <a href={`tel:${conv.other_party.phone}`} className="font-semibold text-forest-dark tabular-nums hover:text-forest">
                          {conv.other_party.phone}
                        </a>
                      </>
                    ) : (
                      <>
                        <LockIcon className="w-3 h-3" />
                        <span className="truncate">Nomor HP dibuka setelah ada pesanan</span>
                      </>
                    )}
                  </div>
                </div>
              </header>

              <div ref={messageListRef} className="flex-1 px-4 sm:px-6 py-2 overflow-y-auto flex flex-col gap-4">
                {/* Kartu konteks: layanan yang sedang dibicarakan + tindakan lanjut */}
                <div className="self-center w-full max-w-xl rounded-[24px] bg-sage-bar/30 p-2.5 flex flex-col gap-2">
                  <div className="rounded-[18px] bg-white p-4 flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-3">
                      <span className="px-2.5 py-1 rounded-full bg-forest text-white text-xs font-semibold">Layanan</span>
                      <button
                        type="button"
                        onClick={go(`/jasa/${conv.service.id}`)}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-forest-dark hover:text-forest"
                      >
                        <ExternalLinkIcon className="w-3.5 h-3.5" />
                        Lihat Jasa
                      </button>
                    </div>
                    <p className="text-sm font-semibold text-forest-dark leading-snug">{conv.service.title}</p>
                    <p className="text-xs text-sage-muted">
                      {[conv.service.category, serviceModeLabels[conv.service.service_mode], `Mulai ${formatRupiah(conv.service.starting_price)}`]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  </div>
                  <p className="px-2 text-xs text-sage-muted leading-relaxed">
                    Kesepakatan biaya dan jadwal baru berlaku setelah dituangkan dalam penawaran resmi dan disetujui pelanggan.
                  </p>
                  <button
                    type="button"
                    onClick={go(isProvider ? '/mitra/permintaan-langsung' : `/jasa/${conv.service.id}/tanya`)}
                    className="w-full min-h-[44px] px-4 rounded-2xl bg-white hover:bg-cream text-sm font-medium text-forest-dark flex items-center justify-between gap-3 transition-colors"
                  >
                    {isProvider ? 'Lihat permintaan & buat penawaran' : 'Ajukan permintaan resmi ke mitra'}
                    <ChevronRightIcon className="w-4 h-4 text-forest" />
                  </button>
                </div>

                {conv.messages.length === 0 ? (
                  <p className="text-center py-6 text-sm text-sage-muted">Belum ada pesan. Tulis pesan pertama Anda di bawah.</p>
                ) : (
                  conv.messages.map((msg) => {
                    const isMe = msg.is_me;
                    return (
                      <div key={msg.id} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                        <div
                          className={`max-w-[82%] sm:max-w-[70%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap break-words flex flex-col gap-2 ${
                            isMe ? 'bg-forest text-white rounded-br-md' : 'bg-white text-forest-dark rounded-bl-md shadow-soft'
                          }`}
                        >
                          {msg.attachment_url && (
                            <button
                              type="button"
                              onClick={() => setPhotoPreview({ url: msg.attachment_url, caption: msg.body })}
                              className="block rounded-xl overflow-hidden"
                              aria-label="Perbesar foto"
                            >
                              <img src={msg.attachment_url} alt={msg.body || 'Foto lampiran'} loading="lazy" className="max-h-56 w-auto rounded-xl" />
                            </button>
                          )}
                          {msg.body && <span>{msg.body}</span>}
                        </div>
                        <div className="text-[10px] text-sage-muted mt-1 px-1 flex items-center gap-1.5">
                          <span className="tabular-nums">{formatTime(msg.created_at)}</span>
                          {isMe &&
                            (msg.read_at ? (
                              <span className="text-forest font-semibold flex items-center gap-0.5">
                                <CheckIcon className="w-3 h-3" /> Dibaca
                              </span>
                            ) : (
                              <span>Terkirim</span>
                            ))}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Kolom tulis mengambang: lampiran di kiri, tombol kirim bulat di kanan */}
              <form onSubmit={handleSendMessage} className="p-3 sm:p-5 pt-2 sm:pt-2">
                <div className="max-w-2xl mx-auto rounded-[28px] bg-sage-bar/35 p-2 flex flex-col gap-2">
                  {attachment && (
                    <div className="flex items-center gap-2 p-1.5 pr-2 bg-white rounded-2xl self-start">
                      <img src={attachment.url} alt="" className="w-11 h-11 rounded-xl object-cover" />
                      <span className="text-xs text-sage-muted max-w-[150px] truncate">{attachment.file.name}</span>
                      <button
                        type="button"
                        onClick={clearAttachment}
                        className="w-8 h-8 flex items-center justify-center rounded-full text-sage-muted hover:text-rust-red hover:bg-cream"
                        aria-label="Hapus lampiran"
                      >
                        <XIcon className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                  <div className="flex items-end gap-2 bg-white rounded-[22px] p-1.5 shadow-soft">
                    <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={handlePickFile} className="sr-only" id="chat-file" />
                    <label
                      htmlFor="chat-file"
                      className="w-10 h-10 shrink-0 flex items-center justify-center rounded-full bg-cream text-sage-muted hover:text-forest hover:bg-sage-pastel cursor-pointer transition-colors"
                      title="Lampirkan foto"
                    >
                      <PaperclipIcon className="w-4 h-4" />
                      <span className="sr-only">Lampirkan foto</span>
                    </label>
                    <textarea
                      rows={1}
                      value={messageInput}
                      onChange={(e) => setMessageInput(e.target.value.slice(0, 3000))}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          handleSendMessage(e);
                        }
                      }}
                      placeholder={attachment ? 'Tambahkan keterangan (opsional)' : 'Tulis pesan...'}
                      aria-label="Isi pesan"
                      className="flex-1 min-w-0 max-h-32 min-h-[40px] py-2.5 px-1 text-sm bg-transparent focus:outline-none resize-none placeholder:text-sage-muted/70 [field-sizing:content]"
                      disabled={sending}
                    />
                    <button
                      type="submit"
                      disabled={sending || (!messageInput.trim() && !attachment)}
                      aria-label="Kirim pesan"
                      className="w-10 h-10 shrink-0 flex items-center justify-center rounded-full bg-forest hover:bg-forest-hover text-white transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      {sending ? (
                        <span className="w-4 h-4 rounded-full border-2 border-current border-t-transparent animate-spin" aria-hidden="true" />
                      ) : (
                        <SendIcon className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
              </form>
            </>
          )}
        </section>
      </div>

      <PhotoPreviewModal
        isOpen={Boolean(photoPreview)}
        onClose={() => setPhotoPreview(null)}
        photoUrl={photoPreview?.url}
        title="Foto dari percakapan"
        caption={photoPreview?.caption}
        roleText="Lampiran Chat"
      />
    </div>
  );
};
