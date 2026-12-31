'use client';

import { useActionState, useState } from 'react';
import {
  FolderTree,
  Landmark,
  Tag as TagIcon,
  Plus,
  Archive,
  ArchiveRestore,
  Trash2,
  CornerDownRight,
  AlertCircle,
  Pencil,
  Check,
  X,
  User,
  Upload,
  Database,
  Download,
} from 'lucide-react';
import type { Account, Category, Tag } from '@/db/schema';
import {
  createAccountAction,
  createCategoryAction,
  createTagAction,
  deleteTagAction,
  renameAccountAction,
  renameCategoryAction,
  renameTagAction,
  toggleArchiveAccountAction,
  updateProfileAction,
  toggleArchiveCategoryAction,
} from '@/lib/actions/settings';
import { localToday } from '@/lib/dates';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

type Props = {
  accounts: Account[];
  categories: Category[];
  tags: Tag[];
  profile: {
    username: string;
    avatarUrl: string | null;
  };
};

type Tab = 'profile' | 'categories' | 'accounts' | 'tags' | 'data';

type EditingItem = { type: 'category' | 'account' | 'tag'; id: number } | null;

function formatCurrency(cents: number) {
  return (cents / 100).toLocaleString('it-IT', {
    style: 'currency',
    currency: 'EUR',
  });
}

export function SettingsClient({
  accounts,
  categories,
  tags,
  profile,
}: Props) {
  const [activeTab, setActiveTab] = useState<Tab>('categories');
  const [editing, setEditing] = useState<EditingItem>(null);
  const [editValue, setEditValue] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  const [catState, catAction, catPending] = useActionState(
    createCategoryAction,
    undefined
  );
  const [accState, accAction, accPending] = useActionState(
    createAccountAction,
    undefined
  );
  const [tagState, tagAction, tagPending] = useActionState(
    createTagAction,
    undefined
  );

  const startEdit = (
    type: 'category' | 'account' | 'tag',
    id: number,
    currentName: string
  ) => {
    setEditing({ type, id });
    setEditValue(currentName);
    setEditError(null);
  };

  const cancelEdit = () => {
    setEditing(null);
    setEditValue('');
    setEditError(null);
  };

  const saveEdit = async () => {
    if (!editing) return;
    setIsSavingEdit(true);
    setEditError(null);

    let result;
    if (editing.type === 'category') {
      result = await renameCategoryAction(editing.id, editValue);
    } else if (editing.type === 'account') {
      result = await renameAccountAction(editing.id, editValue);
    } else {
      result = await renameTagAction(editing.id, editValue);
    }

    setIsSavingEdit(false);

    if (result?.error) {
      setEditError(result.error);
      return;
    }

    cancelEdit();
  };

  const handleEditKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      saveEdit();
    } else if (e.key === 'Escape') {
      cancelEdit();
    }
  };

  const parentCategories = categories.filter((c) => c.parentId === null);
  const getChildren = (parentId: number) =>
    categories.filter((c) => c.parentId === parentId);

  const [profileState, profileAction, profilePending] = useActionState(
    updateProfileAction,
    undefined
  );
  // Il default del DB punta a un file che non esiste e il server lo rifiuta
  const [avatarPreview, setAvatarPreview] = useState(
    profile.avatarUrl?.startsWith('/images/') ? '' : profile.avatarUrl ?? ''
  );
  const [avatarError, setAvatarError] = useState<string | null>(null);

  const handleAvatarFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setAvatarError('Image must be smaller than 2MB');
      return;
    }
    setAvatarError(null);
    const reader = new FileReader();
    reader.onloadend = () => setAvatarPreview(reader.result as string);
    reader.readAsDataURL(file);
  };

  const tabs: { id: Tab; label: string; icon: React.ElementType }[] = [
    { id: 'categories', label: 'Categories', icon: FolderTree },
    { id: 'accounts', label: 'Accounts', icon: Landmark },
    { id: 'tags', label: 'Tags', icon: TagIcon },
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'data', label: 'Data', icon: Database },
  ];

  return (
    <div className="space-y-6">
      {/* Tabs */}
      <div className="inline-flex items-center gap-1 rounded-xl border border-slate-800 bg-slate-900/70 p-1">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                cancelEdit();
              }}
              className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-slate-100'
              }`}
            >
              <Icon className="h-4 w-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Inline edit error banner */}
      {editError && (
        <div className="flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-400">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{editError}</span>
        </div>
      )}

      {/* --- DATA TAB --- */}
      {activeTab === 'data' && (
        <Card className="max-w-xl border-slate-800 bg-slate-900/70">
          <CardHeader>
            <CardTitle className="text-lg text-slate-100">
              Export and Backup
            </CardTitle>
            <CardDescription className="text-slate-400">
              Keep a copy of your data outside the app
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {[
              {
                href: '/api/export/csv',
                label: 'Export CSV',
                help: 'All your transactions, for Excel or other spreadsheets.',
              },
              {
                href: '/api/export/backup',
                label: 'Download backup',
                help: 'A database with all your data. See the README to restore it. The file is not encrypted, so store it somewhere safe.',
              },
            ].map(({ href, label, help }) => (
              <div key={href} className="space-y-2">
                <a
                  href={href}
                  download
                  className="inline-flex items-center gap-2 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-500"
                >
                  <Download className="h-4 w-4" />
                  {label}
                </a>
                <p className="text-xs text-slate-500">{help}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* --- PROFILE TAB --- */}
      {activeTab === 'profile' && (
        <Card className="max-w-xl border-slate-800 bg-slate-900/70">
          <CardHeader>
            <CardTitle className="text-lg text-slate-100">
              Profile Settings
            </CardTitle>
            <CardDescription className="text-slate-400">
              Customize your username and profile picture
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form action={profileAction} className="space-y-6">
              {(profileState?.error || avatarError) && (
                <div className="flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-400">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{avatarError || profileState?.error}</span>
                </div>
              )}

              {profileState?.success && (
                <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-400">
                  <Check className="h-4 w-4 shrink-0" />
                  <span>Profile updated successfully</span>
                </div>
              )}

              {/* Avatar Preview & Upload */}
              <div className="flex flex-wrap items-center gap-4">
                <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-full border border-slate-700 bg-slate-950">
                  {avatarPreview ? (
                    <img
                      src={avatarPreview}
                      alt="Avatar preview"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-slate-500">
                      <User className="h-8 w-8" />
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-sm font-medium text-slate-100 transition-colors hover:bg-slate-700">
                      <Upload className="h-4 w-4" />
                      Upload photo
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleAvatarFile}
                        className="sr-only"
                      />
                    </label>
                    {avatarPreview && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setAvatarPreview('')}
                        className="text-slate-400 hover:text-red-400"
                      >
                        Remove
                      </Button>
                    )}
                  </div>
                  <p className="text-xs text-slate-500">
                    PNG, JPG or WEBP. Max 2MB.
                  </p>
                </div>
              </div>

              <input type="hidden" name="avatarUrl" value={avatarPreview} />

              {/* Username */}
              <div className="space-y-2">
                <Label htmlFor="profile-username" className="text-slate-300">
                  Username
                </Label>
                <Input
                  id="profile-username"
                  name="username"
                  defaultValue={profile.username}
                  required
                  className="border-slate-700 bg-slate-950/60 text-slate-100"
                />
              </div>

              <Button
                type="submit"
                disabled={profilePending}
                className="bg-blue-600 text-white hover:bg-blue-500"
              >
                {profilePending ? 'Saving...' : 'Save Profile'}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {/* --- CATEGORIES TAB --- */}
      {activeTab === 'categories' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="border-slate-800 bg-slate-900/70 lg:col-span-1 h-fit">
            <CardHeader>
              <CardTitle className="text-lg text-slate-100">
                Add Category
              </CardTitle>
              <CardDescription className="text-slate-400">
                Create a main category or a subcategory under an existing one
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form action={catAction} className="space-y-4">
                {catState?.error && (
                  <div className="flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-400">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{catState.error}</span>
                  </div>
                )}

                <div className="space-y-2">
                  <Label htmlFor="cat-name" className="text-slate-300">
                    Name
                  </Label>
                  <Input
                    id="cat-name"
                    name="name"
                    placeholder="e.g. Transport, Flights, Food"
                    required
                    className="border-slate-700 bg-slate-950/60 text-slate-100 placeholder:text-slate-500"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="cat-type" className="text-slate-300">
                    Type
                  </Label>
                  <select
                    id="cat-type"
                    name="type"
                    defaultValue="expense"
                    className="flex h-9 w-full rounded-md border border-slate-700 bg-slate-950/60 px-3 py-1 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="expense">Expense</option>
                    <option value="income">Income</option>
                  </select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="cat-parent" className="text-slate-300">
                    Parent Category (optional)
                  </Label>
                  <select
                    id="cat-parent"
                    name="parentId"
                    defaultValue="none"
                    className="flex h-9 w-full rounded-md border border-slate-700 bg-slate-950/60 px-3 py-1 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="none">None (Main category)</option>
                    {parentCategories
                      .filter((c) => !c.isArchived)
                      .map((parent) => (
                        <option key={parent.id} value={parent.id}>
                          {parent.name} ({parent.type})
                        </option>
                      ))}
                  </select>
                </div>

                <Button
                  type="submit"
                  disabled={catPending}
                  className="w-full bg-blue-600 text-white hover:bg-blue-500"
                >
                  <Plus className="mr-2 h-4 w-4" />
                  {catPending ? 'Adding...' : 'Add Category'}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="border-slate-800 bg-slate-900/70 lg:col-span-2">
            <CardHeader>
              <CardTitle className="text-lg text-slate-100">
                Your Categories
              </CardTitle>
              <CardDescription className="text-slate-400">
                Rename or archive categories to keep past charts intact
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {parentCategories.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500">
                  No categories yet. Add your first one on the left.
                </p>
              ) : (
                parentCategories.map((parent) => {
                  const children = getChildren(parent.id);
                  const isEditingParent =
                    editing?.type === 'category' && editing.id === parent.id;

                  return (
                    <div
                      key={parent.id}
                      className="rounded-lg border border-slate-800 bg-slate-950/40 p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        {isEditingParent ? (
                          <div className="flex flex-1 items-center gap-2">
                            <Input
                              value={editValue}
                              onChange={(e) => setEditValue(e.target.value)}
                              onKeyDown={handleEditKeyDown}
                              autoFocus
                              className="h-8 border-slate-700 bg-slate-900 text-slate-100"
                            />
                            <Button
                              variant="ghost"
                              size="icon"
                              disabled={isSavingEdit}
                              onClick={saveEdit}
                              title="Save"
                              className="h-8 w-8 text-emerald-400 hover:bg-emerald-500/10 hover:text-emerald-300"
                            >
                              <Check className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={cancelEdit}
                              title="Cancel"
                              className="h-8 w-8 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                            >
                              <X className="h-4 w-4" />
                            </Button>
                          </div>
                        ) : (
                          <>
                            <div className="flex items-center gap-2.5">
                              <span
                                className={`font-medium ${
                                  parent.isArchived
                                    ? 'text-slate-500 line-through'
                                    : 'text-slate-100'
                                }`}
                              >
                                {parent.name}
                              </span>
                              <span
                                className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                                  parent.type === 'income'
                                    ? 'bg-emerald-500/10 text-emerald-400'
                                    : 'bg-rose-500/10 text-rose-400'
                                }`}
                              >
                                {parent.type}
                              </span>
                            </div>
                            <div className="flex items-center gap-1">
                              <Button
                                variant="ghost"
                                size="icon"
                                title="Rename"
                                onClick={() =>
                                  startEdit('category', parent.id, parent.name)
                                }
                                className="h-8 w-8 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                title={
                                  parent.isArchived ? 'Restore' : 'Archive'
                                }
                                onClick={() =>
                                  toggleArchiveCategoryAction(
                                    parent.id,
                                    parent.isArchived
                                  )
                                }
                                className="h-8 w-8 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                              >
                                {parent.isArchived ? (
                                  <ArchiveRestore className="h-4 w-4" />
                                ) : (
                                  <Archive className="h-4 w-4" />
                                )}
                              </Button>
                            </div>
                          </>
                        )}
                      </div>

                      {children.length > 0 && (
                        <div className="mt-2 space-y-1.5 border-l border-slate-800 pl-4">
                          {children.map((child) => {
                            const isEditingChild =
                              editing?.type === 'category' &&
                              editing.id === child.id;

                            return (
                              <div
                                key={child.id}
                                className="flex items-center justify-between gap-2 text-sm"
                              >
                                {isEditingChild ? (
                                  <div className="flex flex-1 items-center gap-2">
                                    <CornerDownRight className="h-3.5 w-3.5 shrink-0 text-slate-600" />
                                    <Input
                                      value={editValue}
                                      onChange={(e) =>
                                        setEditValue(e.target.value)
                                      }
                                      onKeyDown={handleEditKeyDown}
                                      autoFocus
                                      className="h-7 border-slate-700 bg-slate-900 text-sm text-slate-100"
                                    />
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      disabled={isSavingEdit}
                                      onClick={saveEdit}
                                      title="Save"
                                      className="h-7 w-7 text-emerald-400 hover:bg-emerald-500/10"
                                    >
                                      <Check className="h-3.5 w-3.5" />
                                    </Button>
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      onClick={cancelEdit}
                                      title="Cancel"
                                      className="h-7 w-7 text-slate-400 hover:bg-slate-800"
                                    >
                                      <X className="h-3.5 w-3.5" />
                                    </Button>
                                  </div>
                                ) : (
                                  <>
                                    <div className="flex items-center gap-2">
                                      <CornerDownRight className="h-3.5 w-3.5 text-slate-600" />
                                      <span
                                        className={
                                          child.isArchived
                                            ? 'text-slate-500 line-through'
                                            : 'text-slate-300'
                                        }
                                      >
                                        {child.name}
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-1">
                                      <Button
                                        variant="ghost"
                                        size="icon"
                                        title="Rename"
                                        onClick={() =>
                                          startEdit(
                                            'category',
                                            child.id,
                                            child.name
                                          )
                                        }
                                        className="h-7 w-7 text-slate-500 hover:bg-slate-800 hover:text-slate-200"
                                      >
                                        <Pencil className="h-3.5 w-3.5" />
                                      </Button>
                                      <Button
                                        variant="ghost"
                                        size="icon"
                                        title={
                                          child.isArchived
                                            ? 'Restore'
                                            : 'Archive'
                                        }
                                        onClick={() =>
                                          toggleArchiveCategoryAction(
                                            child.id,
                                            child.isArchived
                                          )
                                        }
                                        className="h-7 w-7 text-slate-500 hover:bg-slate-800 hover:text-slate-200"
                                      >
                                        {child.isArchived ? (
                                          <ArchiveRestore className="h-3.5 w-3.5" />
                                        ) : (
                                          <Archive className="h-3.5 w-3.5" />
                                        )}
                                      </Button>
                                    </div>
                                  </>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* --- ACCOUNTS TAB --- */}
      {activeTab === 'accounts' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="border-slate-800 bg-slate-900/70 lg:col-span-1 h-fit">
            <CardHeader>
              <CardTitle className="text-lg text-slate-100">
                Add Account
              </CardTitle>
              <CardDescription className="text-slate-400">
                Bank accounts, cards, or cash wallets
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form action={accAction} className="space-y-4">
                {accState?.error && (
                  <div className="flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-400">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{accState.error}</span>
                  </div>
                )}

                <div className="space-y-2">
                  <Label htmlFor="acc-name" className="text-slate-300">
                    Account Name
                  </Label>
                  <Input
                    id="acc-name"
                    name="name"
                    placeholder="e.g. BPM, Revolut, Cash"
                    required
                    className="border-slate-700 bg-slate-950/60 text-slate-100 placeholder:text-slate-500"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="acc-desc" className="text-slate-300">
                    Description (optional)
                  </Label>
                  <Input
                    id="acc-desc"
                    name="description"
                    placeholder="Main checking account"
                    className="border-slate-700 bg-slate-950/60 text-slate-100 placeholder:text-slate-500"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="acc-balance" className="text-slate-300">
                    Initial Balance (€)
                  </Label>
                  <Input
                    id="acc-balance"
                    name="initialBalance"
                    type="number"
                    step="0.01"
                    defaultValue="0.00"
                    className="border-slate-700 bg-slate-950/60 text-slate-100"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="acc-balance-date" className="text-slate-300">
                    Balance Reference Date{' '}
                    <span className="text-xs font-normal text-slate-500">(optional)</span>
                  </Label>
                  <Input
                    id="acc-balance-date"
                    name="initialBalanceDate"
                    type="date"
                    defaultValue={localToday()}
                    className="border-slate-700 bg-slate-950/60 text-slate-100"
                  />
                  <p className="text-[11px] text-slate-500">
                    Only transactions on or after this date affect the account balance. Older ones still show up in charts.
                  </p>
                </div>

                <Button
                  type="submit"
                  disabled={accPending}
                  className="w-full bg-blue-600 text-white hover:bg-blue-500"
                >
                  <Plus className="mr-2 h-4 w-4" />
                  {accPending ? 'Adding...' : 'Add Account'}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="border-slate-800 bg-slate-900/70 lg:col-span-2">
            <CardHeader>
              <CardTitle className="text-lg text-slate-100">
                Your Accounts
              </CardTitle>
              <CardDescription className="text-slate-400">
                Rename, archive, or restore your accounts
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {accounts.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500">
                  No accounts yet. Add your first account on the left.
                </p>
              ) : (
                accounts.map((acc) => {
                  const isEditingAcc =
                    editing?.type === 'account' && editing.id === acc.id;

                  return (
                    <div
                      key={acc.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/40 p-3.5"
                    >
                      {isEditingAcc ? (
                        <div className="flex flex-1 items-center gap-2">
                          <Input
                            value={editValue}
                            onChange={(e) => setEditValue(e.target.value)}
                            onKeyDown={handleEditKeyDown}
                            autoFocus
                            className="h-8 border-slate-700 bg-slate-900 text-slate-100"
                          />
                          <Button
                            variant="ghost"
                            size="icon"
                            disabled={isSavingEdit}
                            onClick={saveEdit}
                            title="Save"
                            className="h-8 w-8 text-emerald-400 hover:bg-emerald-500/10"
                          >
                            <Check className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={cancelEdit}
                            title="Cancel"
                            className="h-8 w-8 text-slate-400 hover:bg-slate-800"
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      ) : (
                        <>
                          <div>
                            <div className="flex items-center gap-2">
                              <span
                                className={`font-medium ${
                                  acc.isArchived
                                    ? 'text-slate-500 line-through'
                                    : 'text-slate-100'
                                }`}
                              >
                                {acc.name}
                              </span>
                              <span className="text-xs text-slate-500">
                                Initial: {formatCurrency(acc.initialBalance)}
                              </span>
                            </div>
                            {acc.description && (
                              <p className="mt-0.5 text-xs text-slate-400">
                                {acc.description}
                              </p>
                            )}
                          </div>
                          <div className="flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              title="Rename"
                              onClick={() =>
                                startEdit('account', acc.id, acc.name)
                              }
                              className="h-8 w-8 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              title={acc.isArchived ? 'Restore' : 'Archive'}
                              onClick={() =>
                                toggleArchiveAccountAction(
                                  acc.id,
                                  acc.isArchived
                                )
                              }
                              className="h-8 w-8 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                            >
                              {acc.isArchived ? (
                                <ArchiveRestore className="h-4 w-4" />
                              ) : (
                                <Archive className="h-4 w-4" />
                              )}
                            </Button>
                          </div>
                        </>
                      )}
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* --- TAGS TAB --- */}
      {activeTab === 'tags' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="border-slate-800 bg-slate-900/70 lg:col-span-1 h-fit">
            <CardHeader>
              <CardTitle className="text-lg text-slate-100">Add Tag</CardTitle>
              <CardDescription className="text-slate-400">
                Use tags for trips, projects, or events (e.g. barcelona, trip)
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form action={tagAction} className="space-y-4">
                {tagState?.error && (
                  <div className="flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-400">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{tagState.error}</span>
                  </div>
                )}

                <div className="space-y-2">
                  <Label htmlFor="tag-name" className="text-slate-300">
                    Tag Name
                  </Label>
                  <Input
                    id="tag-name"
                    name="name"
                    placeholder="e.g. barcelona"
                    required
                    className="border-slate-700 bg-slate-950/60 text-slate-100 placeholder:text-slate-500"
                  />
                </div>

                <Button
                  type="submit"
                  disabled={tagPending}
                  className="w-full bg-blue-600 text-white hover:bg-blue-500"
                >
                  <Plus className="mr-2 h-4 w-4" />
                  {tagPending ? 'Adding...' : 'Add Tag'}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="border-slate-800 bg-slate-900/70 lg:col-span-2">
            <CardHeader>
              <CardTitle className="text-lg text-slate-100">
                Your Tags
              </CardTitle>
              <CardDescription className="text-slate-400">
                Rename tags or delete them without deleting transactions
              </CardDescription>
            </CardHeader>
            <CardContent>
              {tags.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500">
                  No tags yet. Create one like &quot;barcelona&quot; or &quot;trip&quot;.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {tags.map((tag) => {
                    const isEditingTag =
                      editing?.type === 'tag' && editing.id === tag.id;

                    return isEditingTag ? (
                      <div
                        key={tag.id}
                        className="flex items-center gap-1 rounded-full border border-blue-500/50 bg-slate-950/80 px-2 py-1"
                      >
                        <span className="pl-1 text-sm text-blue-400">#</span>
                        <input
                          value={editValue}
                          onChange={(e) => setEditValue(e.target.value)}
                          onKeyDown={handleEditKeyDown}
                          autoFocus
                          className="w-28 bg-transparent text-sm text-slate-100 outline-none"
                        />
                        <button
                          type="button"
                          disabled={isSavingEdit}
                          onClick={saveEdit}
                          title="Save"
                          className="p-0.5 text-emerald-400 hover:text-emerald-300"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={cancelEdit}
                          title="Cancel"
                          className="p-0.5 text-slate-400 hover:text-slate-200"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div
                        key={tag.id}
                        className="flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-950/60 px-3 py-1.5 text-sm text-slate-200"
                      >
                        <span className="text-blue-400">#</span>
                        <span>{tag.name}</span>
                        <button
                          type="button"
                          title="Rename tag"
                          onClick={() => startEdit('tag', tag.id, tag.name)}
                          className="ml-1 text-slate-500 transition-colors hover:text-slate-200"
                        >
                          <Pencil className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          title="Delete tag"
                          onClick={() => deleteTagAction(tag.id)}
                          className="text-slate-500 transition-colors hover:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}