import { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import {
  isAdmin,
  getAllUsers,
  createUser,
  updateUser,
  deactivateUser,
  activateUser,
  deleteUser,
  resetUserPassword,
  UserProfile,
  UserRole
} from '@/services/authorization';
import { toast } from '@/hooks/use-toast';
import { useIsMobile } from '@/hooks/use-mobile';
import { PageHeader } from '@/components/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  Plus,
  Pencil,
  KeyRound,
  Trash2,
  Search,
  ChevronLeft,
  ChevronRight,
  Shield,
  User,
  RefreshCw,
  UserCheck,
  UserX,
  type LucideIcon,
} from 'lucide-react';

const FIELD_CLASS =
  'h-11 rounded-lg border-[#cbd5e1] bg-white text-sm text-[#0f172a] placeholder:text-[#64748b] focus-visible:ring-[#4f46e5]';
const SELECT_ITEM_CLASS = 'min-h-[44px] rounded-md focus:bg-[#eef2ff] focus:text-[#3730a3]';

interface UserAction {
  key: 'toggle' | 'edit' | 'password' | 'delete';
  /** Texto curto, visível no celular. */
  label: string;
  /** Nome acessível: diz a ação e a pessoa. */
  name: string;
  icon: LucideIcon;
  danger?: boolean;
  run: () => void;
}

const formatDate = (iso: string) => new Date(iso).toLocaleDateString('pt-BR');

const RoleTag = ({ role }: { role: UserRole }) => {
  const admin = role === 'ADM';
  const Icon = admin ? Shield : User;
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border px-2 py-1 text-xs font-medium ${
        admin ? 'border-[#c7d2fe] bg-[#eef2ff] text-[#3730a3]' : 'border-[#e5e7eb] bg-[#f8fafc] text-[#475569]'
      }`}
    >
      <Icon className="h-3 w-3" aria-hidden="true" />
      {admin ? 'Administrador' : 'Usuário'}
    </span>
  );
};

const StatusTag = ({ active }: { active: boolean }) => (
  <span className={`inline-flex items-center gap-2 text-xs ${active ? 'text-[#0f172a]' : 'text-[#556478]'}`}>
    <span className={`h-1.5 w-1.5 rounded-full ${active ? 'bg-[#15803d]' : 'bg-[#b91c1c]'}`} aria-hidden="true" />
    {active ? 'Ativo' : 'Inativo'}
  </span>
);

const UserIdentity = ({ user }: { user: UserProfile }) => (
  <>
    <p className="text-sm font-medium text-[#0f172a] [overflow-wrap:anywhere]">{user.nome || 'Sem nome'}</p>
    <p className="mt-0.5 text-sm text-[#556478] [overflow-wrap:anywhere]">{user.email || 'Sem e-mail'}</p>
  </>
);

/** As mesmas ações nas duas visões; no celular o texto aparece sob o ícone. */
const UserActions = ({ userId, actions, showLabels }: { userId: string; actions: UserAction[]; showLabels: boolean }) => (
  <div className={showLabels ? 'grid grid-cols-4' : 'flex justify-end'}>
    {actions.map(({ key, label, name, icon: Icon, danger, run }) => (
      <button
        key={key}
        type="button"
        onClick={run}
        aria-label={name}
        title={showLabels ? undefined : name}
        data-testid={`button-${key}-${userId}`}
        className={`inline-flex min-h-[44px] min-w-[44px] flex-col items-center justify-center gap-1 rounded-lg py-1.5 text-xs text-[#556478] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#4f46e5] ${
          danger ? 'hover:bg-red-50 hover:text-red-700' : 'hover:bg-[#f1f5f9] hover:text-[#0f172a]'
        }`}
      >
        <Icon className="h-4 w-4" aria-hidden="true" />
        {showLabels && label}
      </button>
    ))}
  </div>
);

const AdminPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isMobile = useIsMobile();

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [totalUsers, setTotalUsers] = useState(0);
  const [loading, setLoading] = useState(true);
  const [hasAdminAccess, setHasAdminAccess] = useState(false);

  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState<UserRole | ''>('');
  const [activeFilter, setActiveFilter] = useState<boolean | null>(null);

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [isPasswordDialogOpen, setIsPasswordDialogOpen] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
  const [formLoading, setFormLoading] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  // Os diálogos não têm gatilho próprio, então o Radix não devolve o foco sozinho: guardamos quem abriu.
  const openerRef = useRef<HTMLElement | null>(null);
  const rememberOpener = () => {
    openerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  };
  const returnFocus = () => {
    if (openerRef.current?.isConnected) openerRef.current.focus();
  };

  const [formData, setFormData] = useState({
    nome: '',
    email: '',
    senha: '',
    role: 'USER' as UserRole,
  });

  const checkAdminAccess = useCallback(async () => {
    if (!user) {
      navigate('/login');
      return;
    }

    const userId = user.id;
    const adminStatus = await isAdmin(userId);

    if (!adminStatus) {
      toast({
        title: 'Acesso negado',
        description: 'Apenas administradores podem acessar esta página.',
        variant: 'destructive',
      });
      navigate('/matrix');
      return;
    }

    setHasAdminAccess(true);
  }, [user, navigate]);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const { users: loadedUsers, total } = await getAllUsers(
        page,
        pageSize,
        { search: searchTerm, role: roleFilter, active: activeFilter }
      );
      setUsers(loadedUsers);
      setTotalUsers(total);
    } catch (error) {
      console.error("Failed to load users", error);
      toast({
        title: 'Erro ao carregar',
        description: 'Não foi possível buscar os usuários.',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, searchTerm, roleFilter, activeFilter]);

  useEffect(() => {
    checkAdminAccess();
  }, [checkAdminAccess]);

  useEffect(() => {
    if (hasAdminAccess) {
      loadUsers();
    }
  }, [hasAdminAccess, loadUsers]);

  const handleCreateUser = async () => {
    if (!formData.email || !formData.nome || !formData.senha) {
      toast({
        title: 'Erro de Validação',
        description: 'Preencha os campos obrigatórios.',
        variant: 'destructive',
      });
      return;
    }

    if (formData.senha.length < 8) {
      toast({
        title: 'Senha muito curta',
        description: 'Use pelo menos 8 caracteres.',
        variant: 'destructive',
      });
      return;
    }

    setFormLoading(true);
    const result = await createUser(formData);

    if (result.success) {
      toast({
        title: 'Usuário criado',
        description: 'A nova conta já pode ser usada.',
      });
      setIsCreateModalOpen(false);
      resetForm();
      loadUsers();
    } else {
      toast({
        title: 'Não foi possível salvar',
        description: result.error || 'Erro ao criar o usuário.',
        variant: 'destructive',
      });
    }
    setFormLoading(false);
  };

  const handleUpdateUser = async () => {
    if (!selectedUser) return;

    setFormLoading(true);
    const result = await updateUser(selectedUser.id, {
      nome: formData.nome,
      role: formData.role,
    });

    if (result.success) {
      toast({
        title: 'Usuário atualizado',
        description: 'Os dados e o perfil foram salvos.',
      });
      setIsEditModalOpen(false);
      resetForm();
      loadUsers();
    } else {
      toast({
        title: 'Não foi possível salvar',
        description: result.error || 'Erro ao atualizar o usuário.',
        variant: 'destructive',
      });
    }
    setFormLoading(false);
  };

  const handleDeleteUser = async () => {
    if (!selectedUser) return;

    setFormLoading(true);
    const result = await deleteUser(selectedUser.id);

    if (result.success) {
      toast({
        title: 'Usuário excluído',
        description: 'A conta foi removida.',
      });
      setIsDeleteDialogOpen(false);
      setSelectedUser(null);
      await loadUsers();
      // A linha sumiu com o botão que tinha o foco: a lista recebe o foco no lugar dele.
      window.setTimeout(() => listRef.current?.focus(), 0);
    } else {
      toast({
        title: 'Não foi possível excluir',
        description: result.error || 'Erro ao excluir o usuário.',
        variant: 'destructive',
      });
    }
    setFormLoading(false);
  };

  const handleToggleUserStatus = async (userToToggle: UserProfile) => {
    const action = userToToggle.active ? deactivateUser : activateUser;
    const result = await action(userToToggle.id);

    if (result.success) {
      toast({
        title: 'Situação alterada',
        description: `Usuário ${userToToggle.active ? 'desativado' : 'reativado'} com sucesso.`,
      });
      loadUsers();
    } else {
      toast({
        title: 'Não foi possível alterar',
        description: result.error || 'Erro ao mudar a situação do usuário.',
        variant: 'destructive',
      });
    }
  };

  const openEditModal = (userToEdit: UserProfile) => {
    rememberOpener();
    setSelectedUser(userToEdit);
    setFormData({
      nome: userToEdit.nome || '',
      email: userToEdit.email || '',
      senha: '',
      role: userToEdit.role,
    });
    setIsEditModalOpen(true);
  };

  const openPasswordDialog = (target: UserProfile) => {
    rememberOpener();
    setSelectedUser(target);
    setNewPassword('');
    setIsPasswordDialogOpen(true);
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;
    setFormLoading(true);
    const result = await resetUserPassword(selectedUser.id, newPassword);
    if (result.success) {
      toast({ title: 'Senha redefinida', description: 'Avise a pessoa. Ela precisa entrar de novo com a nova senha.' });
      setIsPasswordDialogOpen(false);
      setNewPassword('');
    } else {
      toast({ title: 'Não foi possível redefinir', description: result.error || 'Erro ao redefinir a senha.', variant: 'destructive' });
    }
    setFormLoading(false);
  };

  const openDeleteDialog = (userToDelete: UserProfile) => {
    rememberOpener();
    setSelectedUser(userToDelete);
    setIsDeleteDialogOpen(true);
  };

  const resetForm = () => {
    setFormData({
      nome: '',
      email: '',
      senha: '',
      role: 'USER',
    });
    setSelectedUser(null);
  };

  const totalPages = Math.ceil(totalUsers / pageSize);

  const actionsFor = (u: UserProfile): UserAction[] => {
    const who = u.nome || u.email || 'usuário sem nome';
    return [
      u.active
        ? { key: 'toggle', label: 'Desativar', name: `Desativar ${who}`, icon: UserX, run: () => handleToggleUserStatus(u) }
        : { key: 'toggle', label: 'Reativar', name: `Reativar ${who}`, icon: UserCheck, run: () => handleToggleUserStatus(u) },
      { key: 'edit', label: 'Editar', name: `Editar ${who}`, icon: Pencil, run: () => openEditModal(u) },
      { key: 'password', label: 'Senha', name: `Redefinir a senha de ${who}`, icon: KeyRound, run: () => openPasswordDialog(u) },
      { key: 'delete', label: 'Excluir', name: `Excluir ${who}`, icon: Trash2, danger: true, run: () => openDeleteDialog(u) },
    ];
  };

  if (!hasAdminAccess) {
    return (
      <p role="status" className="py-20 text-center text-sm text-[#556478]">
        Verificando permissão...
      </p>
    );
  }

  return (
    <div className="min-h-screen bg-transparent text-[#0f172a] font-sans pb-8 lg:px-8 relative">
      <div className="container mx-auto max-w-7xl">
        <PageHeader
          title="Administração"
          subtitle="Gerencie usuários e permissões de acesso."
          actions={
            <Button
              onClick={() => { rememberOpener(); resetForm(); setIsCreateModalOpen(true); }}
              className="h-11 rounded-lg"
              data-testid="button-create-user"
            >
              <Plus aria-hidden="true" />
              Novo usuário
            </Button>
          }
        />

        {/* Busca e filtros */}
        <div className="mb-4 flex flex-col gap-2 lg:flex-row">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#556478]"
              aria-hidden="true"
            />
            <Input
              placeholder="Nome ou e-mail"
              aria-label="Buscar usuários por nome ou e-mail"
              value={searchTerm}
              onChange={(e) => { setSearchTerm(e.target.value); setPage(1); }}
              className={`${FIELD_CLASS} pl-10`}
              data-testid="input-search-users"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <Select value={roleFilter || 'all'} onValueChange={(v) => { setRoleFilter(v === 'all' ? '' : v as UserRole); setPage(1); }}>
              <SelectTrigger className={`${FIELD_CLASS} sm:w-[200px]`} data-testid="select-role-filter" aria-label="Filtrar por perfil">
                <SelectValue placeholder="Perfil" />
              </SelectTrigger>
              <SelectContent className="op-light rounded-lg border-[#e5e7eb] bg-white text-[#0f172a]">
                <SelectItem value="all" className={SELECT_ITEM_CLASS}>Todos os perfis</SelectItem>
                <SelectItem value="ADM" className={SELECT_ITEM_CLASS}>Administradores</SelectItem>
                <SelectItem value="USER" className={SELECT_ITEM_CLASS}>Usuários</SelectItem>
              </SelectContent>
            </Select>

            <Select
              value={activeFilter === null ? 'all' : activeFilter ? 'active' : 'inactive'}
              onValueChange={(v) => {
                setActiveFilter(v === 'all' ? null : v === 'active');
                setPage(1);
              }}
            >
              <SelectTrigger className={`${FIELD_CLASS} w-auto flex-1 sm:w-[200px] sm:flex-none`} data-testid="select-status-filter" aria-label="Filtrar por situação">
                <SelectValue placeholder="Situação" />
              </SelectTrigger>
              <SelectContent className="op-light rounded-lg border-[#e5e7eb] bg-white text-[#0f172a]">
                <SelectItem value="all" className={SELECT_ITEM_CLASS}>Todas as situações</SelectItem>
                <SelectItem value="active" className={SELECT_ITEM_CLASS}>Ativos</SelectItem>
                <SelectItem value="inactive" className={SELECT_ITEM_CLASS}>Inativos</SelectItem>
              </SelectContent>
            </Select>

            <Button
              variant="outline"
              onClick={loadUsers}
              className="h-11 w-11 shrink-0 rounded-lg border-[#cbd5e1] bg-white p-0 text-[#556478]"
              data-testid="button-refresh"
              aria-label="Atualizar lista"
              title="Atualizar lista"
            >
              <RefreshCw aria-hidden="true" />
            </Button>
          </div>
        </div>

        {/* Usuários: lista no celular, tabela a partir de 768px. Só uma das duas é renderizada. */}
        <div
          ref={listRef}
          tabIndex={-1}
          role="region"
          aria-label="Lista de usuários"
          aria-busy={loading}
          className="overflow-hidden rounded-lg border border-[#e5e7eb] bg-white focus:outline-none"
        >
          {/* Ao recarregar, a lista atual continua na tela: trocá-la pelo aviso apagaria o foco e faria a página pular. */}
          {loading && users.length === 0 ? (
            <p role="status" className="flex min-h-[300px] items-center justify-center text-sm text-[#556478]">
              Carregando usuários...
            </p>
          ) : users.length === 0 ? (
            <div className="flex min-h-[300px] flex-col items-center justify-center px-4 text-center">
              <p className="text-sm font-medium text-[#0f172a]">Nenhum usuário encontrado</p>
              <p className="mt-1 text-sm text-[#556478]">Mude a busca ou os filtros.</p>
            </div>
          ) : isMobile ? (
            <ul aria-label="Usuários" className="divide-y divide-[#e5e7eb]">
              {users.map((u) => (
                <li key={u.id} className="px-3 pb-2 pt-4" data-testid={`row-user-${u.id}`}>
                  <UserIdentity user={u} />
                  <div className="mb-2 mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
                    <RoleTag role={u.role} />
                    <StatusTag active={u.active} />
                    <span className="text-xs tabular-nums text-[#556478]">Criado em {formatDate(u.criado_em)}</span>
                  </div>
                  <UserActions userId={u.id} actions={actionsFor(u)} showLabels />
                </li>
              ))}
            </ul>
          ) : (
            <table className="w-full text-left" aria-label="Usuários">
              <thead className="border-b border-[#e5e7eb] text-xs text-[#556478]">
                <tr>
                  <th scope="col" className="py-3 pl-4 pr-3 font-semibold">Usuário</th>
                  <th scope="col" className="whitespace-nowrap px-3 py-3 font-semibold">Perfil e situação</th>
                  <th scope="col" className="whitespace-nowrap px-3 py-3 font-semibold">Criado em</th>
                  <th scope="col" className="py-3 pl-3 pr-4 text-right font-semibold">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e5e7eb]">
                {users.map((u) => (
                  <tr key={u.id} className="transition-colors hover:bg-[#f8fafc]" data-testid={`row-user-${u.id}`}>
                    <td className="py-3 pl-4 pr-3"><UserIdentity user={u} /></td>
                    <td className="px-3 py-3">
                      <div className="flex flex-col items-start gap-1.5 lg:flex-row lg:items-center lg:gap-4">
                        <RoleTag role={u.role} />
                        <StatusTag active={u.active} />
                      </div>
                    </td>
                    <td className="px-3 py-3 text-xs tabular-nums text-[#556478]">{formatDate(u.criado_em)}</td>
                    <td className="py-3 pl-3 pr-4"><UserActions userId={u.id} actions={actionsFor(u)} showLabels={false} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {/* Paginação */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e5e7eb] px-3 py-3 text-xs text-[#556478] sm:px-4">
            <p className="tabular-nums">{users.length} de {totalUsers} usuários</p>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}
                className="h-11 rounded-lg border-[#cbd5e1] bg-white px-3 text-[#0f172a]"
                data-testid="button-prev-page"
                aria-label="Página anterior"
              >
                <ChevronLeft aria-hidden="true" /> <span className="hidden sm:inline">Anterior</span>
              </Button>
              <p className="whitespace-nowrap tabular-nums">Pág. {page} de {totalPages || 1}</p>
              <Button
                variant="outline"
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                className="h-11 rounded-lg border-[#cbd5e1] bg-white px-3 text-[#0f172a]"
                data-testid="button-next-page"
                aria-label="Próxima página"
              >
                <span className="hidden sm:inline">Próxima</span> <ChevronRight aria-hidden="true" />
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Novo usuário */}
      <Dialog open={isCreateModalOpen} onOpenChange={setIsCreateModalOpen}>
        <DialogContent onCloseAutoFocus={returnFocus} className="op-light bg-white border-[#e5e7eb] rounded-lg p-0 overflow-hidden sm:max-w-[450px]">
          <div className="p-6">
            <DialogHeader className="mb-6">
              <DialogTitle className="text-xl text-[#0f172a]">Novo usuário</DialogTitle>
              <DialogDescription className="text-sm text-[#556478]">
                Crie uma conta de acesso.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-5 flex flex-col">
              <div className="space-y-1.5">
                <Label htmlFor="nome" className="text-sm text-[#0f172a]">Nome</Label>
                <Input
                  id="nome"
                  value={formData.nome}
                  onChange={(e) => setFormData({ ...formData, nome: e.target.value })}
                  placeholder="Nome completo"
                  className={FIELD_CLASS}
                  data-testid="input-nome"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="email" className="text-sm text-[#0f172a]">E-mail</Label>
                <Input
                  id="email"
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="nome@exemplo.com"
                  className={FIELD_CLASS}
                  data-testid="input-email"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="senha" className="text-sm text-[#0f172a]">Senha</Label>
                <Input
                  id="senha"
                  type="password"
                  value={formData.senha}
                  onChange={(e) => setFormData({ ...formData, senha: e.target.value })}
                  placeholder="Mínimo de 8 caracteres"
                  className={FIELD_CLASS}
                  data-testid="input-senha"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="role" className="text-sm text-[#0f172a]">Perfil</Label>
                <Select value={formData.role} onValueChange={(v) => setFormData({ ...formData, role: v as UserRole })}>
                  <SelectTrigger id="role" className={FIELD_CLASS} data-testid="select-role">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="op-light rounded-lg border-[#e5e7eb] bg-white text-[#0f172a]">
                    <SelectItem value="USER" className={SELECT_ITEM_CLASS}>Usuário comum</SelectItem>
                    <SelectItem value="ADM" className={SELECT_ITEM_CLASS}>Administrador</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="mt-8 flex gap-3">
              <Button variant="outline" className="h-11 flex-1 rounded-lg border-[#cbd5e1] bg-white text-[#0f172a]" onClick={() => setIsCreateModalOpen(false)}>
                Cancelar
              </Button>
              <Button className="h-11 flex-1 rounded-lg" onClick={handleCreateUser} disabled={formLoading} data-testid="button-confirm-create">
                {formLoading ? 'Criando...' : 'Criar usuário'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Editar usuário */}
      <Dialog open={isEditModalOpen} onOpenChange={setIsEditModalOpen}>
        <DialogContent onCloseAutoFocus={returnFocus} className="op-light bg-white border-[#e5e7eb] rounded-lg p-0 overflow-hidden sm:max-w-[450px]">
          <div className="p-6">
            <DialogHeader className="mb-6">
              <DialogTitle className="text-xl text-[#0f172a]">Editar usuário</DialogTitle>
              <DialogDescription className="text-sm text-[#556478]">
                Mude o nome ou o perfil de acesso.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-5 flex flex-col">
              <div className="space-y-1.5">
                <Label htmlFor="edit-nome" className="text-sm text-[#0f172a]">Nome</Label>
                <Input
                  id="edit-nome"
                  value={formData.nome}
                  onChange={(e) => setFormData({ ...formData, nome: e.target.value })}
                  className={FIELD_CLASS}
                  data-testid="input-edit-nome"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-email" className="text-sm text-[#0f172a]">E-mail</Label>
                <Input
                  id="edit-email"
                  type="email"
                  value={formData.email}
                  readOnly
                  aria-readonly="true"
                  className={`${FIELD_CLASS} bg-[#f1f5f9] text-[#475569]`}
                  data-testid="input-edit-email"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-role" className="text-sm text-[#0f172a]">Perfil</Label>
                <Select value={formData.role} onValueChange={(v) => setFormData({ ...formData, role: v as UserRole })}>
                  <SelectTrigger id="edit-role" className={FIELD_CLASS} data-testid="select-edit-role">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="op-light rounded-lg border-[#e5e7eb] bg-white text-[#0f172a]">
                    <SelectItem value="USER" className={SELECT_ITEM_CLASS}>Usuário comum</SelectItem>
                    <SelectItem value="ADM" className={SELECT_ITEM_CLASS}>Administrador</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="mt-8 flex gap-3">
              <Button variant="outline" className="h-11 flex-1 rounded-lg border-[#cbd5e1] bg-white text-[#0f172a]" onClick={() => setIsEditModalOpen(false)}>
                Cancelar
              </Button>
              <Button className="h-11 flex-1 rounded-lg" onClick={handleUpdateUser} disabled={formLoading} data-testid="button-confirm-edit">
                {formLoading ? 'Salvando...' : 'Salvar alterações'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Redefinir senha */}
      <Dialog open={isPasswordDialogOpen} onOpenChange={setIsPasswordDialogOpen}>
        <DialogContent onCloseAutoFocus={returnFocus} className="op-light bg-white border-[#e5e7eb] rounded-lg sm:max-w-[420px]">
          <form onSubmit={handleResetPassword} className="space-y-4">
            <DialogHeader>
              <DialogTitle className="text-xl text-[#0f172a]">Redefinir senha</DialogTitle>
              <DialogDescription className="text-sm text-[#556478]">
                Defina uma nova senha para {selectedUser?.nome || selectedUser?.email}. A senha antiga deixa de valer e a pessoa sai de todos os aparelhos.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-2">
              <Label htmlFor="admin-new-password" className="text-sm text-[#0f172a]">Nova senha (mínimo 8 caracteres)</Label>
              <Input
                id="admin-new-password"
                type="password"
                autoComplete="new-password"
                minLength={8}
                maxLength={128}
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className={FIELD_CLASS}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsPasswordDialogOpen(false)}>Cancelar</Button>
              <Button type="submit" disabled={formLoading || newPassword.length < 8}>{formLoading ? 'Salvando...' : 'Redefinir senha'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Excluir usuário */}
      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <AlertDialogContent onCloseAutoFocus={returnFocus} className="op-light bg-white border-[#e5e7eb] rounded-lg p-0 overflow-hidden sm:max-w-[450px]">
          <div className="p-6">
            <AlertDialogHeader className="text-left sm:text-left">
              <AlertDialogTitle className="text-xl text-[#0f172a]">Excluir usuário?</AlertDialogTitle>
              <AlertDialogDescription className="text-sm text-[#556478]">
                Você vai excluir a conta{' '}
                <strong className="font-semibold text-[#0f172a] [overflow-wrap:anywhere]">
                  {selectedUser?.email || selectedUser?.nome}
                </strong>
                . O perfil e o acesso são apagados e as sessões abertas são encerradas. Esta ação não pode ser desfeita.
              </AlertDialogDescription>
            </AlertDialogHeader>

            <div className="mt-6 flex justify-end gap-3">
              <AlertDialogCancel className="m-0 h-11 rounded-lg border-[#cbd5e1] bg-white text-[#0f172a]">
                Cancelar
              </AlertDialogCancel>
              <AlertDialogAction
                onClick={handleDeleteUser}
                className="h-11 rounded-lg bg-red-700 text-white hover:bg-red-800"
                data-testid="button-confirm-delete"
              >
                {formLoading ? 'Excluindo...' : 'Excluir'}
              </AlertDialogAction>
            </div>
          </div>
        </AlertDialogContent>
      </AlertDialog>

    </div>
  );
};

export default AdminPage;

