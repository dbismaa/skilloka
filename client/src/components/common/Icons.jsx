// Ikon aplikasi memakai lucide-react. Nama ekspor dipertahankan agar seluruh halaman memakai satu sumber ikon;
// ukuran bawaan bisa ditimpa lewat className (mis. "w-5 h-5").
import React from 'react';
import {
  Search, MapPin, ShieldCheck, Star, Check, X, ChevronDown, ChevronRight, ChevronLeft, ArrowLeft, ArrowRight,
  SlidersHorizontal, ExternalLink, CircleAlert, Info, Phone, Clock, Wrench, Menu, WashingMachine, Scissors,
  AirVent, Cpu, Droplets, Store, House, Plus, Trash2, CircleCheck, ReceiptText, MessageCircle, ClipboardList,
  CalendarDays, Lock, Send, Bell, Image, Eye, Heart, Flag, List, Map, Columns2, User, Paperclip, Pencil, Leaf, LogOut,
} from 'lucide-react';

const icon = (Component, defaultSize = 'w-4 h-4') => {
  const Icon = ({ className = defaultSize, ...props }) => <Component className={className} aria-hidden="true" {...props} />;
  Icon.displayName = Component.displayName || 'Icon';
  return Icon;
};

/** Ikon yang bisa diisi penuh (bintang rating, hati favorit). */
const fillable = (Component, defaultSize) => {
  const Icon = ({ className = defaultSize, filled = false, ...props }) => (
    <Component className={className} fill={filled ? 'currentColor' : 'none'} aria-hidden="true" {...props} />
  );
  return Icon;
};

export const SearchIcon = icon(Search, 'w-5 h-5');
export const MapPinIcon = icon(MapPin, 'w-5 h-5');
export const ShieldCheckIcon = icon(ShieldCheck);
export const StarIcon = fillable(Star, 'w-4 h-4');
export const CheckIcon = icon(Check, 'w-5 h-5');
export const XIcon = icon(X, 'w-5 h-5');
export const ChevronDownIcon = icon(ChevronDown);
export const ChevronRightIcon = icon(ChevronRight);
export const ChevronLeftIcon = icon(ChevronLeft);
export const ArrowLeftIcon = icon(ArrowLeft);
export const ArrowRightIcon = icon(ArrowRight);
export const FilterIcon = icon(SlidersHorizontal, 'w-5 h-5');
export const ExternalLinkIcon = icon(ExternalLink);
export const AlertCircleIcon = icon(CircleAlert, 'w-5 h-5');
export const InfoIcon = icon(Info, 'w-5 h-5');
export const PhoneIcon = icon(Phone);
export const ClockIcon = icon(Clock);
export const WrenchIcon = icon(Wrench);
export const MenuIcon = icon(Menu, 'w-6 h-6');
export const WashingMachineIcon = icon(WashingMachine);
export const ScissorsIcon = icon(Scissors);
export const AirVentIcon = icon(AirVent);
export const CpuIcon = icon(Cpu);
export const PipeIcon = icon(Droplets);
export const StoreIcon = icon(Store);
export const HomeIcon = icon(House);
export const PlusIcon = icon(Plus);
export const TrashIcon = icon(Trash2);
export const CheckCircleIcon = icon(CircleCheck);
export const ReceiptIcon = icon(ReceiptText);
export const ChatIcon = icon(MessageCircle);
export const ClipboardIcon = icon(ClipboardList);
export const CalendarIcon = icon(CalendarDays, 'w-5 h-5');
export const LockIcon = icon(Lock);
export const SendIcon = icon(Send);
export const BellIcon = icon(Bell, 'w-5 h-5');
export const PhotoIcon = icon(Image);
export const EyeIcon = icon(Eye);
export const HeartIcon = fillable(Heart, 'w-5 h-5');
export const FlagIcon = icon(Flag);
export const ListIcon = icon(List);
export const MapIcon = icon(Map);
export const ColumnsIcon = icon(Columns2);
export const UserIcon = icon(User, 'w-5 h-5');
export const PaperclipIcon = icon(Paperclip);
export const EditIcon = icon(Pencil);
export const LeafIcon = icon(Leaf, 'w-5 h-5');
export const LogOutIcon = icon(LogOut);
