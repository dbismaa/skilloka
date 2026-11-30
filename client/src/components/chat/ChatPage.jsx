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
  MapPinIcon,
  CheckIcon,
  ChevronDownIcon,
  StoreIcon,
  ReceiptIcon,
  AlertCircleIcon,
} from '../common/Icons';
import { Button } from '../common/Button';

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

  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const loadConversations = useCallback(async () => {
    try {
      const data = await fetchConversations();
      setConversations(data);
      if (!selectedConvId && data.length > 0 && window.innerWidth >= 768) {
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

  // Sinkronisasi berkala: pesan balasan dan percakapan baru muncul sendiri tanpa memuat ulang halaman.
  // Berhenti sementara saat tab tidak sedang dilihat.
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
    const interval = setInterval(tick, 3000);
    return () => clearInterval(interval);
  }, [selectedConvId, loadConversationDetail]);

  // Gulir ke bawah hanya saat ada pesan baru atau percakapan berganti (bukan setiap sinkronisasi)
  const messageCount = activeConversation?.messages?.length || 0;
  useEffect(() => {
    scrollToBottom();
  }, [activeConversation?.id, messageCount]);

  const handleSendMessage = async (e) => {
    e.preventDefault();
    const text = messageInput.trim();
    if (!text || !selectedConvId || sending) return;

    setSending(true);
    try {
      const newMsg = await sendMessage(selectedConvId, { body: text });
      setMessageInput('');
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
                body: newMsg.body,
                created_at: newMsg.created_at,
              },
            };
          }
          return c;
        })
      );
    } catch (err) {
      toast.error('Gagal mengirim pesan');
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

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-hairline pb-4">
        <div>
          <h1 className="text-2xl font-bold text-ink">Buku Pesan & Percakapan</h1>
          <p className="text-sm text-ink-soft mt-1">
            Komunikasi tertulis dua arah antara pelanggan dan penyedia jasa.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadConversations}
            className="px-3 py-1.5 text-xs font-semibold text-ink bg-paper hover:bg-hairline/60 border border-hairline rounded-md transition-colors"
          >
            Segarkan Daftar
          </button>
        </div>
      </div>

      <div className="bg-surface border border-hairline rounded-lg shadow-sm overflow-hidden grid grid-cols-1 md:grid-cols-12 min-h-[640px] max-h-[820px]">
        <div
          className={`md:col-span-4 lg:col-span-4 border-r border-hairline flex flex-col bg-paper/30 ${
            selectedConvId ? 'hidden md:flex' : 'flex'
          }`}
        >
          <div className="p-3 border-b border-hairline bg-paper/50">
            <div className="relative">
              <input
                type="text"
                placeholder="Cari pesan atau mitra..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-surface border border-hairline rounded focus:outline-none focus:border-brick"
              />
              <SearchIcon className="w-4 h-4 text-ink-soft absolute left-2.5 top-2" />
            </div>
          </div>

          <div className="overflow-y-auto flex-1 divide-y divide-hairline">
            {loadingList ? (
              <div className="p-8 text-center text-xs text-ink-soft">
                Memuat buku percakapan...
              </div>
            ) : filteredConversations.length === 0 ? (
              <div className="p-8 text-center">
                <ChatIcon className="w-8 h-8 text-ink-soft/40 mx-auto mb-2" />
                <p className="text-xs font-bold text-ink">Belum Ada Percakapan</p>
                <p className="text-[11px] text-ink-soft mt-1">
                  Kirim pertanyaan melalui halaman layanan untuk memulai percakapan.
                </p>
              </div>
            ) : (
              filteredConversations.map((conv) => {
                const isSelected = conv.id === selectedConvId;
                return (
                  <div
                    key={conv.id}
                    onClick={() => setSelectedConvId(conv.id)}
                    className={`p-3.5 cursor-pointer transition-colors text-left select-none ${
                      isSelected
                        ? 'bg-paper border-l-4 border-brick pl-2.5'
                        : 'hover:bg-paper/70'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold text-ink truncate">
                            {conv.other_party.name}
                          </span>
                          <span className="text-[10px] px-1 py-0.2 rounded bg-hairline text-ink-soft font-semibold">
                            {conv.other_party.role_label}
                          </span>
                        </div>
                        <p className="text-[11px] text-brick font-medium truncate mt-0.5">
                          {conv.service_title}
                        </p>
                      </div>
                      <span className="text-[10px] text-ink-soft tabular-nums shrink-0 mt-0.5">
                        {formatTime(conv.last_message_at)}
                      </span>
                    </div>

                    <div className="mt-1 flex items-center justify-between gap-2">
                      <p className="text-xs text-ink-soft truncate line-clamp-1">
                        {conv.last_message ? conv.last_message.body : 'Belum ada pesan.'}
                      </p>
                      {conv.unread_count > 0 && (
                        <span className="px-1.5 py-0.2 rounded-full bg-brick text-white text-[10px] font-bold tabular-nums shrink-0">
                          {conv.unread_count}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div
          className={`md:col-span-8 lg:col-span-8 flex flex-col bg-surface ${
            !selectedConvId ? 'hidden md:flex' : 'flex'
          }`}
        >
          {loadingDetail ? (
            <div className="flex-1 flex items-center justify-center text-xs text-ink-soft">
              Memuat isi pesan...
            </div>
          ) : !activeConversation ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-paper/20">
              <ChatIcon className="w-12 h-12 text-ink-soft/30 mb-3" />
              <p className="text-sm font-bold text-ink">Buku Percakapan Belum Dipilih</p>
              <p className="text-xs text-ink-soft max-w-sm mt-1">
                Pilih salah satu percakapan dari daftar di sebelah kiri untuk membaca dan membalas pesan.
              </p>
            </div>
          ) : (
            <>
              <div className="p-3.5 sm:p-4 border-b border-hairline bg-paper/40 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setSelectedConvId(null)}
                    className="md:hidden p-1.5 -ml-1 text-ink-soft hover:text-ink rounded"
                    title="Kembali ke daftar"
                  >
                    <ChevronDownIcon className="w-5 h-5 rotate-90" />
                  </button>

                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-ink">
                        {activeConversation.other_party.name}
                      </span>
                      <span className="text-[10px] px-1.5 py-0.2 rounded bg-hairline text-ink-soft font-semibold">
                        {activeConversation.other_party.role_label}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-ink-soft mt-0.5">
                      <span className="text-brick font-medium">
                        {activeConversation.service.title}
                      </span>
                      <span>•</span>
                      <span className="tabular-nums">
                        Rp {Number(activeConversation.service.starting_price).toLocaleString('id-ID')}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (onNavigate) {
                        onNavigate(`/layanan/${activeConversation.service.id}`);
                      }
                    }}
                    className="text-xs font-semibold px-2.5 py-1.5 bg-paper hover:bg-hairline/60 border border-hairline rounded transition-colors text-ink"
                  >
                    Lihat Jasa
                  </button>

                  {isProvider ? (
                    <button
                      type="button"
                      onClick={() => {
                        if (onNavigate) {
                          onNavigate('/mitra/penawaran');
                        }
                      }}
                      className="text-xs font-semibold px-2.5 py-1.5 bg-brick text-white rounded hover:bg-brick/90 transition-colors"
                    >
                      Kirim Penawaran
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        if (onNavigate) {
                          onNavigate(`/layanan/${activeConversation.service.id}`);
                        }
                      }}
                      className="text-xs font-semibold px-2.5 py-1.5 bg-ink text-white rounded hover:bg-ink/90 transition-colors"
                    >
                      Buat Pesanan
                    </button>
                  )}
                </div>
              </div>

              <div className="flex-1 p-4 overflow-y-auto space-y-4 bg-paper/20">
                <div className="p-3 rounded-md bg-paper border border-hairline text-center text-xs text-ink-soft max-w-lg mx-auto">
                  <div className="font-semibold text-ink mb-0.5">Prinsip Komunikasi Resmi SKILLOKA</div>
                  <div>
                    Semua kesepakatan jadwal dan biaya wajib diformalkan melalui dokumen Penawaran & Pemesanan resmi untuk perlindungan garansi.
                  </div>
                </div>

                {activeConversation.messages.length === 0 ? (
                  <div className="text-center py-10 text-xs text-ink-soft">
                    Belum ada riwayat pesan. Kirim pesan pertama Anda di bawah.
                  </div>
                ) : (
                  activeConversation.messages.map((msg) => {
                    const isMe = msg.is_me;
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                      >
                        <div className="text-[10px] text-ink-soft mb-1 px-1">
                          {isMe ? 'Anda' : msg.sender_name} •{' '}
                          <span className="tabular-nums">{formatTime(msg.created_at)}</span>
                        </div>
                        <div
                          className={`max-w-[80%] rounded-lg p-3 text-xs leading-relaxed whitespace-pre-wrap ${
                            isMe
                              ? 'bg-ink text-white rounded-br-none shadow-sm'
                              : 'bg-surface border border-hairline text-ink rounded-bl-none shadow-sm'
                          }`}
                        >
                          {msg.body}
                        </div>
                        {isMe && (
                          <div className="text-[9px] text-ink-soft mt-0.5 px-1 flex items-center gap-1">
                            {msg.read_at ? (
                              <span className="text-emerald-600 font-semibold flex items-center gap-0.5">
                                <CheckIcon className="w-3 h-3" /> Dibaca
                              </span>
                            ) : (
                              <span>Terkirim</span>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              <form
                onSubmit={handleSendMessage}
                className="p-3 border-t border-hairline bg-surface flex items-end gap-2"
              >
                <div className="flex-1 relative">
                  <textarea
                    rows={2}
                    value={messageInput}
                    onChange={(e) => setMessageInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSendMessage(e);
                      }
                    }}
                    placeholder="Ketik pesan Anda... (Tekan Enter untuk mengirim)"
                    className="w-full p-2.5 text-xs bg-paper border border-hairline rounded-md focus:outline-none focus:border-brick resize-none"
                    disabled={sending}
                  />
                </div>
                <Button
                  type="submit"
                  variant="primary"
                  loading={sending}
                  disabled={!messageInput.trim()}
                  className="px-4 py-2.5 h-[42px] flex items-center gap-1.5"
                >
                  <SendIcon className="w-4 h-4" />
                  <span className="hidden sm:inline">Kirim</span>
                </Button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
