import React, { useState, useEffect, useRef, useCallback, useId } from 'react';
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
  ChevronDownIcon,
} from '../common/Icons';
import { Button } from '../common/Button';

export const ChatPage = ({ onNavigate, initialConversationId = null }) => {
  const { isProvider } = useAuth();
  const toast = useToast();
  const searchId = useId();
  const messageId = useId();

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
    } catch {
      toast.error('Gagal memuat percakapan.');
    } finally {
      setLoadingList(false);
    }
  }, [selectedConvId, toast]);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  const loadConversationDetail = useCallback(
    async (id, silent = false) => {
      if (!id) return;
      if (!silent) setLoadingDetail(true);
      try {
        const detail = await fetchConversationDetail(id);
        setActiveConversation(detail);
        setConversations((prev) =>
          prev.map((c) => (c.id === id ? { ...c, unread_count: 0 } : c))
        );
      } catch {
        if (!silent) toast.error('Gagal memuat pesan percakapan.');
      } finally {
        if (!silent) setLoadingDetail(false);
      }
    },
    [toast]
  );

  useEffect(() => {
    if (selectedConvId) {
      loadConversationDetail(selectedConvId);
    } else {
      setActiveConversation(null);
    }
  }, [selectedConvId, loadConversationDetail]);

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
        // Coba lagi pada putaran berikutnya
      } finally {
        busy = false;
      }
    };
    const interval = setInterval(tick, 3000);
    return () => clearInterval(interval);
  }, [selectedConvId, loadConversationDetail]);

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
    } catch {
      toast.error('Gagal mengirim pesan.');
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
      return new Date(isoString).toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return '';
    }
  };

  return (
    <div className="max-w-7xl mx-auto">
      <div className="mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-hairline pb-4">
        <div>
          <h1 className="text-2xl font-bold text-ink">Pesan & Percakapan</h1>
          <p className="text-sm text-ink-soft mt-1">
            Diskusikan kebutuhan jasa sebelum kesepakatan penawaran diterbitkan.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={loadConversations}>
          Segarkan
        </Button>
      </div>

      <div className="bg-surface border border-hairline rounded-xl shadow-xs overflow-hidden grid grid-cols-1 md:grid-cols-12 min-h-[600px] max-h-[78dvh]">
        <div
          className={`md:col-span-4 border-r border-hairline flex flex-col bg-paper/30 ${
            selectedConvId ? 'hidden md:flex' : 'flex'
          }`}
        >
          <div className="p-3 border-b border-hairline bg-paper/50">
            <div className="relative">
              <label htmlFor={searchId} className="visually-hidden">
                Cari percakapan
              </label>
              <input
                id={searchId}
                type="search"
                placeholder="Cari pesan atau mitra..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                autoCorrect="off"
                spellCheck={false}
                className="w-full min-h-[40px] pl-9 pr-3 py-1.5 text-sm bg-surface border border-border rounded-lg focus:border-brick"
              />
              <SearchIcon className="w-4 h-4 text-ink-soft absolute left-3 top-3" aria-hidden="true" />
            </div>
          </div>

          <div className="overflow-y-auto flex-1 divide-y divide-hairline">
            {loadingList ? (
              <div className="p-8 text-center text-xs text-ink-soft">Memuat percakapan...</div>
            ) : filteredConversations.length === 0 ? (
              <div className="p-8 text-center">
                <ChatIcon className="w-8 h-8 text-ink-soft/40 mx-auto mb-2" aria-hidden="true" />
                <p className="text-sm font-semibold text-ink">Belum Ada Percakapan</p>
                <p className="text-xs text-ink-soft mt-1">
                  Kirim pertanyaan melalui halaman layanan untuk memulai obrolan.
                </p>
              </div>
            ) : (
              filteredConversations.map((conv) => {
                const isSelected = conv.id === selectedConvId;
                return (
                  <button
                    key={conv.id}
                    type="button"
                    aria-current={isSelected ? 'true' : undefined}
                    onClick={() => setSelectedConvId(conv.id)}
                    className={`w-full p-3.5 cursor-pointer transition-colors text-left block ${
                      isSelected
                        ? 'bg-paper border-l-4 border-brick pl-2.5'
                        : 'hover:bg-paper/70'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-bold text-ink truncate">
                            {conv.other_party.name}
                          </span>
                          <span className="text-[11px] px-1.5 py-0.5 rounded bg-hairline/70 text-ink-soft font-medium">
                            {conv.other_party.role_label}
                          </span>
                        </div>
                        <p className="text-xs text-brick font-medium truncate mt-0.5">
                          {conv.service_title}
                        </p>
                      </div>
                      <span className="text-[11px] text-ink-soft tabular-nums shrink-0 mt-0.5">
                        {formatTime(conv.last_message_at)}
                      </span>
                    </div>

                    <div className="mt-1 flex items-center justify-between gap-2">
                      <p className="text-xs text-ink-soft truncate">
                        {conv.last_message ? conv.last_message.body : 'Belum ada pesan.'}
                      </p>
                      {conv.unread_count > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full bg-brick text-white text-[10px] font-bold tabular-nums shrink-0">
                          {conv.unread_count}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        <div
          className={`md:col-span-8 flex flex-col bg-surface ${
            !selectedConvId ? 'hidden md:flex' : 'flex'
          }`}
        >
          {loadingDetail ? (
            <div className="flex-1 flex items-center justify-center text-xs text-ink-soft">
              Memuat isi pesan...
            </div>
          ) : !activeConversation ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-paper/20">
              <ChatIcon className="w-10 h-10 text-ink-soft/30 mb-3" aria-hidden="true" />
              <p className="text-sm font-bold text-ink">Pilih Percakapan</p>
              <p className="text-xs text-ink-soft max-w-sm mt-1">
                Pilih salah satu percakapan di sebelah kiri untuk membaca dan membalas pesan.
              </p>
            </div>
          ) : (
            <>
              <div className="p-3.5 sm:p-4 border-b border-hairline bg-paper/40 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => setSelectedConvId(null)}
                    aria-label="Kembali ke daftar percakapan"
                    className="md:hidden p-1.5 -ml-1 text-ink-soft hover:text-ink rounded-md"
                  >
                    <ChevronDownIcon className="w-5 h-5 rotate-90" aria-hidden="true" />
                  </button>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-ink truncate">
                        {activeConversation.other_party.name}
                      </span>
                      <span className="text-[11px] px-1.5 py-0.5 rounded bg-hairline/70 text-ink-soft font-medium shrink-0">
                        {activeConversation.other_party.role_label}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-ink-soft mt-0.5 truncate">
                      <span className="text-brick font-medium truncate">
                        {activeConversation.service.title}
                      </span>
                      <span aria-hidden="true">•</span>
                      <span className="tabular-nums shrink-0">
                        Rp {Number(activeConversation.service.starting_price).toLocaleString('id-ID')}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onNavigate && onNavigate(`/jasa/${activeConversation.service.id}`)}
                    className="text-xs font-semibold px-3 py-1.5 bg-paper hover:bg-hairline/60 border border-hairline rounded-lg transition-colors text-ink"
                  >
                    Lihat Jasa
                  </button>

                  {isProvider ? (
                    <button
                      type="button"
                      onClick={() => onNavigate && onNavigate('/mitra/permintaan-langsung')}
                      className="text-xs font-semibold px-3 py-1.5 bg-brick text-white rounded-lg hover:bg-brick-dk transition-colors"
                    >
                      Lihat Pertanyaan
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onNavigate && onNavigate(`/jasa/${activeConversation.service.id}/tanya`)}
                      className="text-xs font-semibold px-3 py-1.5 bg-ink text-white rounded-lg hover:bg-black transition-colors"
                    >
                      Ajukan Permintaan
                    </button>
                  )}
                </div>
              </div>

              <div className="flex-1 p-4 overflow-y-auto space-y-4 bg-paper/20">
                <div className="p-3 rounded-lg bg-paper border border-hairline text-center text-xs text-ink-soft max-w-lg mx-auto">
                  Semua kesepakatan jadwal dan rincian biaya tetap diformalkan melalui dokumen Penawaran & SPK resmi.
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
                        <div className="text-[11px] text-ink-soft mb-1 px-1">
                          {isMe ? 'Anda' : msg.sender_name} •{' '}
                          <span className="tabular-nums">{formatTime(msg.created_at)}</span>
                        </div>
                        <div
                          className={`max-w-[80%] rounded-xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
                            isMe
                              ? 'bg-ink text-white rounded-br-xs'
                              : 'bg-surface border border-hairline text-ink rounded-bl-xs'
                          }`}
                        >
                          {msg.body}
                        </div>
                        {isMe && (
                          <div className="text-[11px] text-ink-soft mt-0.5 px-1 flex items-center gap-1">
                            {msg.read_at ? (
                              <span className="text-leaf font-medium flex items-center gap-0.5">
                                <CheckIcon className="w-3 h-3" aria-hidden="true" /> Dibaca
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
                <div className="flex-1">
                  <label htmlFor={messageId} className="visually-hidden">
                    Tulis pesan
                  </label>
                  <textarea
                    id={messageId}
                    rows={2}
                    value={messageInput}
                    onChange={(e) => setMessageInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                        e.currentTarget.form?.requestSubmit();
                      }
                    }}
                    placeholder="Ketik pesan Anda... (Enter untuk kirim, Shift+Enter baris baru)"
                    className="w-full p-2.5 text-sm bg-paper border border-border rounded-lg focus:outline-none focus:border-brick resize-none"
                    disabled={sending}
                  />
                </div>
                <Button
                  type="submit"
                  variant="primary"
                  loading={sending}
                  disabled={!messageInput.trim()}
                  className="px-4 py-2.5 h-[44px] flex items-center gap-1.5"
                >
                  <SendIcon className="w-4 h-4" aria-hidden="true" />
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
