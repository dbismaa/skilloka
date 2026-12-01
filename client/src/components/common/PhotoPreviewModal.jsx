import React from 'react';
import { XIcon } from './Icons';

export const PhotoPreviewModal = ({ isOpen, onClose, photoUrl, title, caption, roleText }) => {
    if (!isOpen || !photoUrl) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-forest-dark/60 backdrop-blur-[2px] animate-backdrop-in">
            <div className="bg-white border border-hairline max-w-2xl w-full p-4 sm:p-5 space-y-4 shadow-floating rounded-2xl animate-modal-in">
                <div className="flex items-center justify-between border-b border-hairline pb-3">
                    <div className="space-y-0.5">
                        <span className="text-xs font-medium text-forest">
                            {roleText || 'Pratinjau Bukti Pengerjaan'}
                        </span>
                        <h3 className="text-base font-semibold text-forest-dark">{title || 'Dokumentasi Visual Lapangan'}</h3>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="text-sage-muted hover:text-forest-dark p-1.5 rounded-lg hover:bg-cream transition-colors"
                    >
                        <XIcon className="w-5 h-5" />
                    </button>
                </div>

                <div className="w-full max-h-[70vh] overflow-hidden flex items-center justify-center bg-cream border border-hairline rounded-lg">
                    <img
                        src={photoUrl}
                        alt={title || 'Pratinjau Foto'}
                        className="max-h-[65vh] w-auto max-w-full object-contain"
                    />
                </div>

                {caption && (
                    <div className="p-3 bg-cream border border-hairline text-xs text-forest-dark space-y-1 rounded-lg">
                        <span className="text-xs font-medium text-sage-muted block">Keterangan Teknis</span>
                        <p className="text-sm text-forest-dark leading-relaxed">{caption}</p>
                    </div>
                )}

                <div className="flex justify-end pt-1">
                    <button
                        type="button"
                        onClick={onClose}
                        className="btn-tactile px-4 py-2 rounded-full border border-hairline-strong text-xs font-medium text-forest-dark hover:bg-cream"
                    >
                        Tutup Pratinjau
                    </button>
                </div>
            </div>
        </div>
    );
};
