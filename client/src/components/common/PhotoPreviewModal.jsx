import React from 'react';
import { XIcon } from './Icons';

export const PhotoPreviewModal = ({ isOpen, onClose, photoUrl, title, caption, roleText }) => {
    if (!isOpen || !photoUrl) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/60">
            <div className="bg-surface border-2 border-border max-w-2xl w-full p-4 sm:p-6 space-y-4 shadow-lg">
                <div className="flex items-center justify-between border-b border-hairline pb-3">
                    <div className="space-y-0.5">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-brick">
                            {roleText || 'Pratinjau Bukti Pengerjaan'}
                        </span>
                        <h3 className="text-base font-bold text-ink">{title || 'Dokumentasi Visual Lapangan'}</h3>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="text-ink-soft hover:text-ink p-1 rounded hover:bg-paper"
                    >
                        <XIcon className="w-5 h-5" />
                    </button>
                </div>

                <div className="w-full max-h-[70vh] overflow-hidden flex items-center justify-center bg-paper border border-hairline">
                    <img
                        src={photoUrl}
                        alt={title || 'Pratinjau Foto'}
                        className="max-h-[65vh] w-auto max-w-full object-contain"
                    />
                </div>

                {caption && (
                    <div className="p-3 bg-paper border border-hairline text-xs text-ink space-y-1">
                        <span className="text-[10px] font-bold uppercase text-ink-soft block">Keterangan Teknis:</span>
                        <p className="italic">{caption}</p>
                    </div>
                )}

                <div className="flex justify-end pt-2">
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-4 py-2 border border-hairline text-xs font-bold text-ink hover:bg-paper"
                    >
                        Tutup Pratinjau
                    </button>
                </div>
            </div>
        </div>
    );
};
