import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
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
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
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
  Users,
  Plus,
  Pencil,
  KeyRound,
  Trash2,
  Search,
  ChevronLeft,
  ChevronRight,
  Shield,
  ShieldOff,
  RefreshCw,
  UserCheck,
  UserX,
  Server
} from 'lucide-react';

const AdminPage = () => {
  const { user, profile } = useAuth();
  const navigate = useNavigate();

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [totalUsers, setTotalUsers] = useState(0);
  const [loading, setLoading] = useState(true);
  const [hasAdminAccess, setHasAdminAccess] = useState(false);

  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState<UserRole | ''>('');
  const [activeFilter, setActiveFilter] = useState<boolean | null>(null);
  const [sortBy, setSortBy] = useState('criado_em');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [isPasswordDialogOpen, setIsPasswordDialogOpen] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
  const [formLoading, setFormLoading] = useState(false);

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
        { search: searchTerm, role: roleFilter, active: activeFilter },
        sortBy,
        sortOrder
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
  }, [page, pageSize, searchTerm, roleFilter, activeFilter, sortBy, sortOrder]);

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
        description: 'Use pelo menos 6 caracteres.',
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
      email: formData.email,
      role: formData.role,
      ...(formData.senha ? { senha: formData.senha } : {}),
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
      loadUsers();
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

  if (!hasAdminAccess) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-transparent w-full">
        <div className="flex flex-col items-center space-y-4">
          {/* Industrial Loader */}
          <div className="relative w-16 h-16">
            <div className="absolute inset-0 border-2 border-[var(--industrial-border)] rounded-sm"></div>
            <div className="absolute inset-x-0 top-0 border-t-2 border-[#4f46e5] rounded-sm animate-[scan_2s_ease-in-out_infinite]"></div>
          </div>
          <p className="text-[#4f46e5] font-mono text-sm uppercase tracking-widest animate-pulse">
            Verificando permissão...
          </p>
        </div>
      </div>
    );
  }

  // Animation variants
  const containerVariants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: {
        staggerChildren: 0.05
      }
    }
  };

  const itemVariants = {
    hidden: { y: 20, opacity: 0 },
    show: { y: 0, opacity: 1, transition: { type: "spring", stiffness: 300, damping: 24 } }
  };

  return (
    <div className="min-h-screen w-full relative bg-transparent text-[#0f172a] font-sans selection:bg-[#4f46e5] selection:text-[#0f172a] pb-20">

      {/* Background layer */}
      <div className="absolute inset-0 z-0 industrial-grid opacity-30 pointer-events-none"></div>
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#4f46e5] to-transparent opacity-50 z-0"></div>

      <div className="container mx-auto p-4 md:p-8 max-w-7xl relative z-10 pt-20">

        {/* Header Module */}
        <div className="mb-10 flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="hidden sm:block p-3 bg-[#4f46e5]/10 border border-[#4f46e5]/30 rounded-lg shrink-0">
              <Server className="h-8 w-8 text-[#4f46e5]" strokeWidth={1.5} />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-display font-medium text-[#0f172a] mb-1 uppercase sm:tracking-wider flex items-center gap-3">
                Administração
              </h1>
              <p className="text-sm font-mono text-[#556478] uppercase tracking-widest">
                Gerencie usuários e permissões de acesso
              </p>
            </div>
          </div>

          <Button
            onClick={() => { resetForm(); setIsCreateModalOpen(true); }}
            className="btn-industrial btn-industrial-primary text-white rounded-lg h-12 px-6 flex items-center gap-2"
            data-testid="button-create-user"
          >
            <Plus className="h-4 w-4" strokeWidth={2.5} />
            Novo usuário
          </Button>
        </div>

        {/* Controls Module */}
        <div className="bg-[#f8fafc] backdrop-blur-xl border border-[#e5e7eb] p-5 rounded-lg mb-8">
          <div className="flex flex-col lg:flex-row gap-4">
            <div className="flex-1 relative group">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Search className="h-4 w-4 text-[#556478] group-focus-within:text-[#4f46e5] transition-colors" />
              </div>
              <Input
                placeholder="Buscar por nome ou e-mail..."
                aria-label="Buscar usuários por nome ou e-mail"
                value={searchTerm}
                onChange={(e) => { setSearchTerm(e.target.value); setPage(1); }}
                className="pl-10 h-10 w-full input-industrial rounded-lg bg-white border-[#e5e7eb] focus-visible:ring-0 focus-visible:border-[#4f46e5] text-[#0f172a] placeholder:text-[#64748b]"
                data-testid="input-search-users"
              />
            </div>

            <div className="flex flex-wrap sm:flex-nowrap gap-4 shrink-0 overflow-x-auto pb-1 lg:pb-0">
              <Select value={roleFilter || 'all'} onValueChange={(v) => { setRoleFilter(v === 'all' ? '' : v as UserRole); setPage(1); }}>
                <SelectTrigger className="w-[200px] input-industrial rounded-lg border-[#e5e7eb] bg-white h-10 text-xs font-mono uppercase tracking-wider" data-testid="select-role-filter" aria-label="Filtrar por perfil">
                  <SelectValue placeholder="Perfil" />
                </SelectTrigger>
                <SelectContent className="op-light rounded-lg border-[#e5e7eb] bg-white text-[#0f172a] font-mono text-xs uppercase">
                  <SelectItem value="all" className="focus:bg-[#4f46e5]/20 focus:text-[#0f172a] rounded-lg">Todos os perfis</SelectItem>
                  <SelectItem value="ADM" className="focus:bg-[#4f46e5]/20 focus:text-[#0f172a] rounded-lg">Administradores</SelectItem>
                  <SelectItem value="USER" className="focus:bg-[#4f46e5]/20 focus:text-[#0f172a] rounded-lg">Usuários</SelectItem>
                </SelectContent>
              </Select>

              <Select
                value={activeFilter === null ? 'all' : activeFilter ? 'active' : 'inactive'}
                onValueChange={(v) => {
                  setActiveFilter(v === 'all' ? null : v === 'active');
                  setPage(1);
                }}
              >
                <SelectTrigger className="w-[200px] input-industrial rounded-lg border-[#e5e7eb] bg-white h-10 text-xs font-mono uppercase tracking-wider" data-testid="select-status-filter" aria-label="Filtrar por situação">
                  <SelectValue placeholder="Situação" />
                </SelectTrigger>
                <SelectContent className="op-light rounded-lg border-[#e5e7eb] bg-white text-[#0f172a] font-mono text-xs uppercase">
                  <SelectItem value="all" className="focus:bg-[#4f46e5]/20 focus:text-[#0f172a] rounded-lg">Todas as situações</SelectItem>
                  <SelectItem value="active" className="focus:bg-[#4f46e5]/20 focus:text-[#0f172a] rounded-lg">Ativos</SelectItem>
                  <SelectItem value="inactive" className="focus:bg-[#4f46e5]/20 focus:text-[#0f172a] rounded-lg">Inativos</SelectItem>
                </SelectContent>
              </Select>

              <Button
                variant="outline"
                onClick={loadUsers}
                className="btn-industrial-outline h-10 w-10 p-0 rounded-lg border-[#e5e7eb] bg-white hover:bg-[#4f46e5]/10 hover:border-[#4f46e5]/50 focus:ring-0 shrink-0"
                data-testid="button-refresh"
                title="Atualizar lista"
              >
                <RefreshCw className="h-4 w-4 text-[#556478] group-hover:text-[#4f46e5]" />
              </Button>
            </div>
          </div>
        </div>

        {/* Data Table Module */}
        <div className="bg-white border border-[#e5e7eb] backdrop-blur-md relative overflow-hidden">
          {/* Top accent line */}
          <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-[#f1f5f9] via-zinc-500 to-[#f1f5f9] opacity-30"></div>

          {loading ? (
            <div className="flex flex-col items-center justify-center py-20 min-h-[400px]">
              <div className="w-12 h-12 border border-[var(--industrial-border)] rounded-lg flex items-center justify-center relative overflow-hidden">
                <div className="absolute inset-0 bg-[#4f46e5]/10 animate-pulse"></div>
                <div className="w-full h-[2px] bg-[#4f46e5] animate-[scan_1.5s_ease-in-out_infinite] absolute "></div>
              </div>
              <span className="text-xs font-mono text-[#556478] mt-4 uppercase tracking-[0.2em] animate-pulse">Carregando usuários...</span>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <div className="min-w-[800px]">
                {/* Header Row */}
                <div className="grid grid-cols-12 gap-4 px-6 py-4 border-b border-[#e5e7eb] bg-white font-mono text-[10px] md:text-xs uppercase tracking-widest text-[#556478] font-semibold">
                  <div
                    className="col-span-3 cursor-pointer hover:text-[#4f46e5] transition-colors flex items-center group"
                    onClick={() => { setSortBy('nome'); setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc'); }}
                  >
                    Nome
                    {sortBy === 'nome' && <span className="ml-1 text-[#4f46e5]">{sortOrder === 'asc' ? '▲' : '▼'}</span>}
                  </div>
                  <div
                    className="col-span-3 cursor-pointer hover:text-[#4f46e5] transition-colors flex items-center"
                    onClick={() => { setSortBy('email'); setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc'); }}
                  >
                    E-mail
                    {sortBy === 'email' && <span className="ml-1 text-[#4f46e5]">{sortOrder === 'asc' ? '▲' : '▼'}</span>}
                  </div>
                  <div className="col-span-2">Perfil</div>
                  <div className="col-span-1">Situação</div>
                  <div
                    className="col-span-2 cursor-pointer hover:text-[#4f46e5] transition-colors flex items-center"
                    onClick={() => { setSortBy('criado_em'); setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc'); }}
                  >
                    Criado em
                    {sortBy === 'criado_em' && <span className="ml-1 text-[#4f46e5]">{sortOrder === 'asc' ? '▲' : '▼'}</span>}
                  </div>
                  <div className="col-span-1 text-right">Ações</div>
                </div>

                {/* Rows Content */}
                <div className="min-h-[300px]">
                  {users.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-20 text-center">
                      <ShieldOff className="h-10 w-10 text-[#556478] mb-4" strokeWidth={1} />
                      <p className="font-mono text-sm uppercase tracking-widest text-[#556478]">Nenhum usuário</p>
                      <p className="text-xs text-[#556478] font-mono mt-1">Nenhum resultado para esses filtros.</p>
                    </div>
                  ) : (
                    <motion.div
                      variants={containerVariants}
                      initial="hidden"
                      animate="show"
                      className="flex flex-col"
                    >
                      {users.map((u, i) => (
                        <motion.div
                          key={u.id}
                          variants={itemVariants}
                          className="grid grid-cols-12 gap-4 px-6 py-4 border-b border-[#e5e7eb] items-center hover:bg-white transition-colors group relative"
                          data-testid={`row-user-${u.id}`}
                        >
                          {/* Accent bar on hover */}
                          <div className="absolute left-0 top-0 bottom-0 w-[2px] bg-[#4f46e5] scale-y-0 group-hover:scale-y-100 origin-center transition-transform duration-200"></div>

                          <div className="col-span-3 font-medium text-sm text-[#0f172a] truncate">{u.nome || 'Sem nome'}</div>
                          <div className="col-span-3 text-sm text-[#556478] font-mono truncate">{u.email || '-'}</div>

                          <div className="col-span-2">
                            {u.role === 'ADM' ? (
                              <span className="inline-flex items-center px-2 py-1 text-[10px] uppercase font-mono tracking-widest bg-[#4f46e5]/10 text-[#4f46e5] border border-[#4f46e5]/30 rounded-lg">
                                <Shield className="h-3 w-3 mr-1.5" /> admin
                              </span>
                            ) : (
                              <span className="inline-flex items-center px-2 py-1 text-[10px] uppercase font-mono tracking-widest bg-[#f1f5f9] text-[#556478] border border-[#e5e7eb] rounded-lg">
                                <ShieldOff className="h-3 w-3 mr-1.5" /> usuário
                              </span>
                            )}
                          </div>

                          <div className="col-span-1">
                            {u.active ? (
                              <div className="flex items-center gap-2">
                                <div className="w-1.5 h-1.5 rounded-full bg-[#4f46e5] "></div>
                                <span className="text-[10px] font-mono tracking-widest uppercase text-[#0f172a]">Ativo</span>
                              </div>
                            ) : (
                              <div className="flex items-center gap-2">
                                <div className="w-1.5 h-1.5 rounded-full bg-red-500 "></div>
                                <span className="text-[10px] font-mono tracking-widest uppercase text-[#556478]">Inativo</span>
                              </div>
                            )}
                          </div>

                          <div className="col-span-2 text-xs font-mono text-[#556478] tracking-wider">
                            {new Date(u.criado_em).toLocaleDateString('pt-BR')}
                          </div>

                          <div className="col-span-1 flex justify-end gap-1 opacity-40 group-hover:opacity-100 transition-opacity">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleToggleUserStatus(u)}
                              title={u.active ? 'Desativar usuário' : 'Reativar usuário'}
                              className="h-8 w-8 rounded-lg hover:bg-[#f1f5f9] text-[#556478] hover:text-[#0f172a]"
                              data-testid={`button-toggle-${u.id}`}
                            >
                              {u.active ? <UserX className="h-4 w-4" /> : <UserCheck className="h-4 w-4 text-[#4f46e5]" />}
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => openEditModal(u)}
                              className="h-8 w-8 rounded-lg hover:bg-[#f1f5f9] text-[#556478] hover:text-[#4f46e5]"
                              data-testid={`button-edit-${u.id}`}
                              aria-label={`Editar ${u.nome || u.email}`}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => openPasswordDialog(u)}
                              className="h-8 w-8 rounded-lg hover:bg-[#f1f5f9] text-[#556478] hover:text-[#4f46e5]"
                              data-testid={`button-password-${u.id}`}
                              aria-label={`Redefinir a senha de ${u.nome || u.email}`}
                              title="Redefinir senha"
                            >
                              <KeyRound className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => openDeleteDialog(u)}
                              className="h-8 w-8 rounded-lg hover:bg-red-50 text-[#556478] hover:text-red-600"
                              data-testid={`button-delete-${u.id}`}
                              aria-label={`Excluir ${u.nome || u.email}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </motion.div>
                      ))}
                    </motion.div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Footer Pagination */}
          <div className="border-t border-[#e5e7eb] bg-white p-4 flex items-center justify-between text-xs text-[#556478]">
            <div>
              <span className="text-[#0f172a]">{users.length}</span> de <span className="text-[#0f172a]">{totalUsers}</span> usuários
            </div>

            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}
                className="h-8 rounded-lg border-[#e5e7eb] bg-white hover:bg-white hover:text-[#0f172a] disabled:opacity-30 disabled:border-transparent"
                data-testid="button-prev-page"
              >
                <ChevronLeft className="h-4 w-4 mr-1" /> Anterior
              </Button>
              <div className="px-4 py-1.5 border-y border-[#e5e7eb] bg-white">
                Pág. <span className="text-[#0f172a]">{page}</span>/{totalPages || 1}
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                className="h-8 rounded-lg border-[#e5e7eb] bg-white hover:bg-white hover:text-[#0f172a] disabled:opacity-30 disabled:border-transparent"
                data-testid="button-next-page"
              >
                Próxima <ChevronRight className="h-4 w-4 ml-1" />
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Industrial Modals */}

      {/* CREATE USER MODAL */}
      <Dialog open={isCreateModalOpen} onOpenChange={setIsCreateModalOpen}>
        <DialogContent className="op-light bg-white border-[#e5e7eb] border-l-[3px] border-l-[#4f46e5] rounded-lg p-0 overflow-hidden sm:max-w-[450px]">
          <div className="p-6">
            <DialogHeader className="mb-6">
              <DialogTitle className="font-display uppercase tracking-widest text-xl text-[#0f172a] flex items-center gap-2">
                <Plus className="text-[#4f46e5] h-5 w-5" />
                Novo usuário
              </DialogTitle>
              <DialogDescription className="font-mono text-xs uppercase text-[#556478] tracking-wider">
                Crie uma conta de acesso.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-5 flex flex-col font-mono">
              <div className="space-y-1.5">
                <Label htmlFor="nome" className="text-xs text-[#556478] uppercase tracking-widest">Nome</Label>
                <Input
                  id="nome"
                  value={formData.nome}
                  onChange={(e) => setFormData({ ...formData, nome: e.target.value })}
                  placeholder="Nome completo"
                  className="input-industrial h-11 bg-white"
                  data-testid="input-nome"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="email" className="text-xs text-[#556478] uppercase tracking-widest">E-mail</Label>
                <Input
                  id="email"
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="nome@exemplo.com"
                  className="input-industrial h-11 bg-white"
                  data-testid="input-email"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="senha" className="text-xs text-[#556478] uppercase tracking-widest">Senha</Label>
                <Input
                  id="senha"
                  type="password"
                  value={formData.senha}
                  onChange={(e) => setFormData({ ...formData, senha: e.target.value })}
                  placeholder="********"
                  className="input-industrial h-11 bg-white"
                  data-testid="input-senha"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="role" className="text-xs text-[#556478] uppercase tracking-widest">Perfil</Label>
                <Select value={formData.role} onValueChange={(v) => setFormData({ ...formData, role: v as UserRole })}>
                  <SelectTrigger className="input-industrial h-11 bg-white uppercase tracking-wider" data-testid="select-role">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="op-light bg-white border-[#e5e7eb] text-[#0f172a] font-mono rounded-lg uppercase text-xs">
                    <SelectItem value="USER" className="focus:bg-[#4f46e5]/20 focus:text-[#0f172a] rounded-lg py-2 border-b border-[#e5e7eb]">Usuário comum</SelectItem>
                    <SelectItem value="ADM" className="focus:bg-[#4f46e5]/20 focus:text-[#0f172a] rounded-lg py-2 text-[#4f46e5]">Administrador</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="mt-8 flex gap-3">
              <Button variant="outline" className="flex-1 btn-industrial-outline h-11 border-[#e5e7eb] text-[#556478]" onClick={() => setIsCreateModalOpen(false)}>
                Cancelar
              </Button>
              <Button className="flex-1 btn-industrial btn-industrial-primary text-white h-11" onClick={handleCreateUser} disabled={formLoading} data-testid="button-confirm-create">
                {formLoading ? 'Criando...' : 'Criar usuário'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* EDIT USER MODAL */}
      <Dialog open={isEditModalOpen} onOpenChange={setIsEditModalOpen}>
        <DialogContent className="op-light bg-white border-[#e5e7eb] border-l-[3px] border-l-blue-500 rounded-lg p-0 overflow-hidden sm:max-w-[450px]">
          <div className="p-6">
            <DialogHeader className="mb-6">
              <DialogTitle className="font-display uppercase tracking-widest text-xl text-[#0f172a] flex items-center gap-2">
                <Pencil className="text-blue-500 h-5 w-5" />
                Editar usuário
              </DialogTitle>
              <DialogDescription className="font-mono text-xs uppercase text-[#556478] tracking-wider">
                Alterando a conta: <span className="text-[#0f172a]">{selectedUser?.id.substring(0, 8)}...</span>
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-5 flex flex-col font-mono">
              <div className="space-y-1.5">
                <Label htmlFor="edit-nome" className="text-xs text-[#556478] uppercase tracking-widest">Nome</Label>
                <Input
                  id="edit-nome"
                  value={formData.nome}
                  onChange={(e) => setFormData({ ...formData, nome: e.target.value })}
                  className="input-industrial h-11 bg-white"
                  data-testid="input-edit-nome"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-email" className="text-xs text-[#556478] uppercase tracking-widest">E-mail</Label>
                <Input
                  id="edit-email"
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="input-industrial h-11 bg-white"
                  data-testid="input-edit-email"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-senha" className="text-xs text-[#556478] uppercase tracking-widest">Nova senha</Label>
                <Input
                  id="edit-senha"
                  type="password"
                  value={formData.senha}
                  onChange={(e) => setFormData({ ...formData, senha: e.target.value })}
                  placeholder="Deixe vazio para manter a atual"
                  className="input-industrial h-11 bg-white"
                  data-testid="input-edit-senha"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-role" className="text-xs text-[#556478] uppercase tracking-widest">Perfil</Label>
                <Select value={formData.role} onValueChange={(v) => setFormData({ ...formData, role: v as UserRole })}>
                  <SelectTrigger className="input-industrial h-11 bg-white uppercase tracking-wider" data-testid="select-edit-role">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="op-light bg-white border-[#e5e7eb] text-[#0f172a] font-mono rounded-lg uppercase text-xs">
                    <SelectItem value="USER" className="focus:bg-blue-500/20 focus:text-[#0f172a] rounded-lg py-2 border-b border-[#e5e7eb]">Usuário comum</SelectItem>
                    <SelectItem value="ADM" className="focus:bg-blue-500/20 focus:text-blue-400 rounded-lg py-2 text-[#4f46e5]">Administrador</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="mt-8 flex gap-3">
              <Button variant="outline" className="flex-1 btn-industrial-outline h-11 border-[#e5e7eb] text-[#556478]" onClick={() => setIsEditModalOpen(false)}>
                Cancelar
              </Button>
              <Button className="flex-1 btn-industrial bg-blue-600 hover:bg-blue-500 text-white rounded-lg font-mono uppercase tracking-widest h-11" onClick={handleUpdateUser} disabled={formLoading} data-testid="button-confirm-edit">
                {formLoading ? 'Salvando...' : 'Salvar alterações'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* DELETE DIALOG */}
      <Dialog open={isPasswordDialogOpen} onOpenChange={setIsPasswordDialogOpen}>
        <DialogContent className="op-light bg-white border-[#e5e7eb] rounded-lg sm:max-w-[420px]">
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
                className="h-10 bg-white border-[#e5e7eb] text-[#0f172a]"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsPasswordDialogOpen(false)}>Cancelar</Button>
              <Button type="submit" disabled={formLoading || newPassword.length < 8}>{formLoading ? 'Salvando...' : 'Redefinir senha'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <AlertDialogContent className="op-light bg-white border-red-200 border-t-[3px] border-t-red-600 rounded-lg p-0 overflow-hidden sm:max-w-[450px]">
          <div className="p-6">
            <div className="flex items-center gap-4 mb-4">
              <div className="p-3 rounded-lg bg-red-50 border border-red-200">
                <Trash2 className="h-6 w-6 text-red-600" />
              </div>
              <AlertDialogHeader className="text-left space-y-1">
                <AlertDialogTitle className="font-display uppercase tracking-widest text-xl text-[#0f172a]">
                  Excluir usuário
                </AlertDialogTitle>
                <AlertDialogDescription className="font-mono text-xs text-[#556478] tracking-wider uppercase">
                  Esta ação não pode ser desfeita
                </AlertDialogDescription>
              </AlertDialogHeader>
            </div>

            <div className="py-4 text-sm text-[#556478] font-mono leading-relaxed bg-[#f8fafc] px-4 border border-[#e5e7eb] my-4">
              <p>Você vai excluir a conta:</p>
              <p className="text-[#0f172a] mt-2 font-bold bg-white px-2 py-1 inline-block border border-[#e5e7eb]">
                {selectedUser?.email || selectedUser?.nome}
              </p>
              <p className="mt-4 text-red-600 text-xs">
                O perfil e o acesso serão excluídos, e as sessões abertas serão encerradas.
              </p>
            </div>

            <div className="mt-6 flex gap-3 justify-end">
              <AlertDialogCancel className="btn-industrial-outline rounded-lg font-mono tracking-widest uppercase border-[#e5e7eb] text-[#556478] hover:bg-[#f1f5f9] hover:text-[#0f172a] m-0">
                Cancelar
              </AlertDialogCancel>
              <AlertDialogAction
                onClick={handleDeleteUser}
                className="btn-industrial bg-red-600 hover:bg-red-500 text-white rounded-lg font-mono tracking-widest uppercase w-auto"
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

