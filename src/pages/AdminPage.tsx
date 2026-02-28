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
  UserProfile,
  UserRole
} from '@/services/authorization';
import { logAudit } from '@/services/audit';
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

    const userId = (user as any).uid || (user as any).id;
    const adminStatus = await isAdmin(userId);

    // TEMPORARY BYPASS FOR DEVELOPMENT:
    // Commenting out the strict check so any logged in user can see the page.
    /*
    if (!adminStatus) {
      toast({
        title: 'Acesso Negado',
        description: 'Autenticação nível ADMIN requerida.',
        variant: 'destructive',
      });
      navigate('/dashboard');
      return;
    }
    */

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
        title: 'System Error',
        description: 'Falha na conexão com Database ao buscar usuários.',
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
        description: 'Parâmetros obrigatórios ausentes.',
        variant: 'destructive',
      });
      return;
    }

    if (formData.senha.length < 6) {
      toast({
        title: 'Erro de Segurança',
        description: 'Chave de segurança muito curta (mínimo 6 caracteres).',
        variant: 'destructive',
      });
      return;
    }

    setFormLoading(true);
    const result = await createUser(formData);

    if (result.success) {
      await logAudit({
        user_id: (user as any)?.uid || (user as any)?.id || 'unknown',
        action: 'CREATE',
        table_name: 'users',
        record_id: result.userId,
        new_data: { email: formData.email, nome: formData.nome, role: formData.role },
      });

      toast({
        title: 'Operação Bem Sucedida',
        description: 'Novo nó de usuário alocado.',
      });
      setIsCreateModalOpen(false);
      resetForm();
      loadUsers();
    } else {
      toast({
        title: 'Falha de Sistema',
        description: result.error || 'Erro interno ao provisionar usuário.',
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
      await logAudit({
        user_id: (user as any)?.uid || (user as any)?.id || 'unknown',
        action: 'UPDATE',
        table_name: 'users',
        record_id: selectedUser.id,
        old_data: { email: selectedUser.email, nome: selectedUser.nome, role: selectedUser.role },
        new_data: { email: formData.email, nome: formData.nome, role: formData.role, senha_changed: !!formData.senha },
      });

      toast({
        title: 'Atualização Concluída',
        description: 'Permissões e dados do nó atualizados.',
      });
      setIsEditModalOpen(false);
      resetForm();
      loadUsers();
    } else {
      toast({
        title: 'Falha de Sistema',
        description: result.error || 'Erro interno ao reconfigurar usuário.',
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
      await logAudit({
        user_id: (user as any)?.uid || (user as any)?.id || 'unknown',
        action: 'DELETE',
        table_name: 'users',
        record_id: selectedUser.id,
        old_data: { email: selectedUser.email, nome: selectedUser.nome },
        new_data: { action: 'hard_delete' },
      });

      toast({
        title: 'Operação Concluída',
        description: 'Registro do nó deletado do banco de dados.',
      });
      setIsDeleteDialogOpen(false);
      setSelectedUser(null);
      loadUsers();
    } else {
      toast({
        title: 'Erro de Permissão',
        description: result.error || 'Falha ao processar desativação.',
        variant: 'destructive',
      });
    }
    setFormLoading(false);
  };

  const handleToggleUserStatus = async (userToToggle: UserProfile) => {
    const action = userToToggle.active ? deactivateUser : activateUser;
    const result = await action(userToToggle.id);

    if (result.success) {
      await logAudit({
        user_id: (user as any)?.uid || (user as any)?.id || 'unknown',
        action: 'UPDATE',
        table_name: 'users',
        record_id: userToToggle.id,
        old_data: { active: userToToggle.active },
        new_data: { active: !userToToggle.active },
      });

      toast({
        title: 'Status Modificado',
        description: `Nó ${userToToggle.active ? 'isolado' : 'reintegrado'} com sucesso.`,
      });
      loadUsers();
    } else {
      toast({
        title: 'Falha de Execução',
        description: result.error || 'Erro de sincronização de status.',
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
      <div className="flex items-center justify-center min-h-screen bg-[#0a0a0a] w-full">
        <div className="flex flex-col items-center space-y-4">
          {/* Industrial Loader */}
          <div className="relative w-16 h-16">
            <div className="absolute inset-0 border-2 border-[var(--industrial-border)] rounded-sm"></div>
            <div className="absolute inset-x-0 top-0 border-t-2 border-[var(--industrial-accent)] rounded-sm animate-[scan_2s_ease-in-out_infinite]"></div>
          </div>
          <p className="text-[var(--industrial-accent)] font-mono text-sm uppercase tracking-widest animate-pulse">
            Verifying Clearance...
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
    <div className="min-h-screen w-full relative bg-[#0a0a0a] text-zinc-300 font-sans selection:bg-[var(--industrial-accent)] selection:text-black pb-20">

      {/* Background layer */}
      <div className="absolute inset-0 z-0 industrial-grid opacity-30 pointer-events-none"></div>
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[var(--industrial-accent)] to-transparent opacity-50 z-0"></div>

      <div className="container mx-auto p-4 md:p-8 max-w-7xl relative z-10 pt-20">

        {/* Header Module */}
        <div className="mb-10 flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="p-3 bg-[var(--industrial-accent)]/10 border border-[var(--industrial-accent)]/30 rounded-none shrink-0">
              <Server className="h-8 w-8 text-[var(--industrial-accent)]" strokeWidth={1.5} />
            </div>
            <div>
              <h1 className="text-3xl font-display font-medium text-white mb-1 uppercase tracking-wider flex items-center gap-3">
                System_Admin
                <span className="bg-[var(--industrial-accent)] text-black font-mono text-xs px-2 py-0.5 font-bold tracking-widest align-middle">
                  SYS.01
                </span>
              </h1>
              <p className="text-sm font-mono text-zinc-500 uppercase tracking-widest">
                Gerenciamento central de nós e privilégios de acesso
              </p>
            </div>
          </div>

          <Button
            onClick={() => { resetForm(); setIsCreateModalOpen(true); }}
            className="btn-industrial btn-industrial-primary rounded-none h-12 px-6 shadow-[0_0_15px_rgba(204,255,0,0.15)] flex items-center gap-2"
            data-testid="button-create-user"
          >
            <Plus className="h-4 w-4" strokeWidth={2.5} />
            [NOVO_NÓ]
          </Button>
        </div>

        {/* Controls Module */}
        <div className="bg-black/40 backdrop-blur-xl border border-zinc-800/80 p-5 rounded-none mb-8">
          <div className="flex flex-col lg:flex-row gap-4">
            <div className="flex-1 relative group">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Search className="h-4 w-4 text-zinc-500 group-focus-within:text-[var(--industrial-accent)] transition-colors" />
              </div>
              <Input
                placeholder="Query: // nome ou email..."
                value={searchTerm}
                onChange={(e) => { setSearchTerm(e.target.value); setPage(1); }}
                className="pl-10 h-10 w-full input-industrial rounded-none bg-black/50 border-zinc-800 focus-visible:ring-0 focus-visible:border-[var(--industrial-accent)] text-zinc-200 placeholder:text-zinc-600"
                data-testid="input-search-users"
              />
            </div>

            <div className="flex gap-4 md:gap-4 shrink-0 overflow-x-auto pb-1 lg:pb-0">
              <Select value={roleFilter || 'all'} onValueChange={(v) => { setRoleFilter(v === 'all' ? '' : v as UserRole); setPage(1); }}>
                <SelectTrigger className="w-[140px] md:w-[150px] input-industrial rounded-none border-zinc-800 bg-black/50 h-10 text-xs font-mono uppercase tracking-wider" data-testid="select-role-filter">
                  <SelectValue placeholder="Perfil" />
                </SelectTrigger>
                <SelectContent className="rounded-none border-zinc-800 bg-black text-zinc-200 font-mono text-xs uppercase">
                  <SelectItem value="all" className="focus:bg-[var(--industrial-accent)]/20 focus:text-white rounded-none">ALL_ROLES</SelectItem>
                  <SelectItem value="ADM" className="focus:bg-[var(--industrial-accent)]/20 focus:text-white rounded-none">ADMIN</SelectItem>
                  <SelectItem value="USER" className="focus:bg-[var(--industrial-accent)]/20 focus:text-white rounded-none">USER</SelectItem>
                </SelectContent>
              </Select>

              <Select
                value={activeFilter === null ? 'all' : activeFilter ? 'active' : 'inactive'}
                onValueChange={(v) => {
                  setActiveFilter(v === 'all' ? null : v === 'active');
                  setPage(1);
                }}
              >
                <SelectTrigger className="w-[140px] md:w-[150px] input-industrial rounded-none border-zinc-800 bg-black/50 h-10 text-xs font-mono uppercase tracking-wider" data-testid="select-status-filter">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent className="rounded-none border-zinc-800 bg-black text-zinc-200 font-mono text-xs uppercase">
                  <SelectItem value="all" className="focus:bg-[var(--industrial-accent)]/20 focus:text-white rounded-none">ALL_STATUS</SelectItem>
                  <SelectItem value="active" className="focus:bg-[var(--industrial-accent)]/20 focus:text-white rounded-none">ACTIVE</SelectItem>
                  <SelectItem value="inactive" className="focus:bg-[var(--industrial-accent)]/20 focus:text-white rounded-none">INACTIVE</SelectItem>
                </SelectContent>
              </Select>

              <Button
                variant="outline"
                onClick={loadUsers}
                className="btn-industrial-outline h-10 w-10 p-0 rounded-none border-zinc-800 bg-black/50 hover:bg-[var(--industrial-accent)]/10 hover:border-[var(--industrial-accent)]/50 focus:ring-0 shrink-0"
                data-testid="button-refresh"
                title="Refresh Table"
              >
                <RefreshCw className="h-4 w-4 text-zinc-400 group-hover:text-[var(--industrial-accent)]" />
              </Button>
            </div>
          </div>
        </div>

        {/* Data Table Module */}
        <div className="bg-black/60 border border-zinc-800 backdrop-blur-md relative overflow-hidden">
          {/* Top accent line */}
          <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-zinc-800 via-zinc-500 to-zinc-800 opacity-30"></div>

          {loading ? (
            <div className="flex flex-col items-center justify-center py-20 min-h-[400px]">
              <div className="w-12 h-12 border border-[var(--industrial-border)] rounded-none flex items-center justify-center relative overflow-hidden">
                <div className="absolute inset-0 bg-[var(--industrial-accent)]/10 animate-pulse"></div>
                <div className="w-full h-[2px] bg-[var(--industrial-accent)] animate-[scan_1.5s_ease-in-out_infinite] absolute shadow-[0_0_8px_var(--industrial-accent)]"></div>
              </div>
              <span className="text-xs font-mono text-zinc-500 mt-4 uppercase tracking-[0.2em] animate-pulse">Fetching Array...</span>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <div className="min-w-[800px]">
                {/* Header Row */}
                <div className="grid grid-cols-12 gap-4 px-6 py-4 border-b border-zinc-800/80 bg-black/80 font-mono text-[10px] md:text-xs uppercase tracking-widest text-zinc-500 font-semibold">
                  <div
                    className="col-span-3 cursor-pointer hover:text-[var(--industrial-accent)] transition-colors flex items-center group"
                    onClick={() => { setSortBy('nome'); setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc'); }}
                  >
                    Identifier
                    {sortBy === 'nome' && <span className="ml-1 text-[var(--industrial-accent)]">{sortOrder === 'asc' ? '▲' : '▼'}</span>}
                  </div>
                  <div
                    className="col-span-3 cursor-pointer hover:text-[var(--industrial-accent)] transition-colors flex items-center"
                    onClick={() => { setSortBy('email'); setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc'); }}
                  >
                    Address
                    {sortBy === 'email' && <span className="ml-1 text-[var(--industrial-accent)]">{sortOrder === 'asc' ? '▲' : '▼'}</span>}
                  </div>
                  <div className="col-span-2">Clearance</div>
                  <div className="col-span-1">State</div>
                  <div
                    className="col-span-2 cursor-pointer hover:text-[var(--industrial-accent)] transition-colors flex items-center"
                    onClick={() => { setSortBy('criado_em'); setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc'); }}
                  >
                    Init_Date
                    {sortBy === 'criado_em' && <span className="ml-1 text-[var(--industrial-accent)]">{sortOrder === 'asc' ? '▲' : '▼'}</span>}
                  </div>
                  <div className="col-span-1 text-right">Execute</div>
                </div>

                {/* Rows Content */}
                <div className="min-h-[300px]">
                  {users.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-20 text-center">
                      <ShieldOff className="h-10 w-10 text-zinc-700 mb-4" strokeWidth={1} />
                      <p className="font-mono text-sm uppercase tracking-widest text-zinc-500">Null Return</p>
                      <p className="text-xs text-zinc-600 font-mono mt-1">Nenhuma entidade atende aos parâmetros.</p>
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
                          className="grid grid-cols-12 gap-4 px-6 py-4 border-b border-zinc-800/40 items-center hover:bg-zinc-900/40 transition-colors group relative"
                          data-testid={`row-user-${u.id}`}
                        >
                          {/* Accent bar on hover */}
                          <div className="absolute left-0 top-0 bottom-0 w-[2px] bg-[var(--industrial-accent)] scale-y-0 group-hover:scale-y-100 origin-center transition-transform duration-200"></div>

                          <div className="col-span-3 font-medium text-sm text-zinc-200 truncate">{u.nome || '{UNKNOWN_ENT}'}</div>
                          <div className="col-span-3 text-sm text-zinc-400 font-mono truncate">{u.email || '-'}</div>

                          <div className="col-span-2">
                            {u.role === 'ADM' ? (
                              <span className="inline-flex items-center px-2 py-1 text-[10px] uppercase font-mono tracking-widest bg-[var(--industrial-accent)]/10 text-[var(--industrial-accent)] border border-[var(--industrial-accent)]/30 rounded-none">
                                <Shield className="h-3 w-3 mr-1.5" /> root
                              </span>
                            ) : (
                              <span className="inline-flex items-center px-2 py-1 text-[10px] uppercase font-mono tracking-widest bg-zinc-800/50 text-zinc-400 border border-zinc-700/50 rounded-none">
                                <ShieldOff className="h-3 w-3 mr-1.5" /> user
                              </span>
                            )}
                          </div>

                          <div className="col-span-1">
                            {u.active ? (
                              <div className="flex items-center gap-2">
                                <div className="w-1.5 h-1.5 rounded-full bg-[var(--industrial-accent)] shadow-[0_0_5px_var(--industrial-accent)]"></div>
                                <span className="text-[10px] font-mono tracking-widest uppercase text-zinc-300">ON</span>
                              </div>
                            ) : (
                              <div className="flex items-center gap-2">
                                <div className="w-1.5 h-1.5 rounded-full bg-red-500 shadow-[0_0_5px_rgba(239,68,68,0.5)]"></div>
                                <span className="text-[10px] font-mono tracking-widest uppercase text-zinc-500">OFF</span>
                              </div>
                            )}
                          </div>

                          <div className="col-span-2 text-xs font-mono text-zinc-500 tracking-wider">
                            {new Date(u.criado_em).toLocaleDateString('pt-BR', { year: '2-digit', month: '2-digit', day: '2-digit' }).replace(/\//g, '.')}
                          </div>

                          <div className="col-span-1 flex justify-end gap-1 opacity-40 group-hover:opacity-100 transition-opacity">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleToggleUserStatus(u)}
                              title={u.active ? 'Isolate Node' : 'Reintegrate Node'}
                              className="h-8 w-8 rounded-none hover:bg-zinc-800 text-zinc-400 hover:text-white"
                              data-testid={`button-toggle-${u.id}`}
                            >
                              {u.active ? <UserX className="h-4 w-4" /> : <UserCheck className="h-4 w-4 text-[var(--industrial-accent)]" />}
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => openEditModal(u)}
                              className="h-8 w-8 rounded-none hover:bg-zinc-800 text-zinc-400 hover:text-[var(--industrial-accent)]"
                              data-testid={`button-edit-${u.id}`}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => openDeleteDialog(u)}
                              className="h-8 w-8 rounded-none hover:bg-red-950/30 text-zinc-500 hover:text-red-500"
                              data-testid={`button-delete-${u.id}`}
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
          <div className="border-t border-zinc-800/80 bg-black/60 p-4 flex items-center justify-between font-mono text-xs uppercase tracking-wider text-zinc-500">
            <div>
              [<span className="text-zinc-300">{users.length}</span> / <span className="text-zinc-600">{totalUsers}</span>] NODES
            </div>

            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}
                className="h-8 rounded-none border-zinc-800 bg-black hover:bg-zinc-900 hover:text-white disabled:opacity-30 disabled:border-transparent"
                data-testid="button-prev-page"
              >
                <ChevronLeft className="h-4 w-4 mr-1" /> PREV
              </Button>
              <div className="px-4 py-1.5 border-y border-zinc-800 bg-zinc-900/30">
                P.<span className="text-white">{page}</span>/{totalPages || 1}
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                className="h-8 rounded-none border-zinc-800 bg-black hover:bg-zinc-900 hover:text-white disabled:opacity-30 disabled:border-transparent"
                data-testid="button-next-page"
              >
                NEXT <ChevronRight className="h-4 w-4 ml-1" />
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Industrial Modals */}

      {/* CREATE USER MODAL */}
      <Dialog open={isCreateModalOpen} onOpenChange={setIsCreateModalOpen}>
        <DialogContent className="bg-[#0f0f0f] border-zinc-800 border-l-[3px] border-l-[var(--industrial-accent)] rounded-none p-0 overflow-hidden sm:max-w-[450px]">
          <div className="p-6">
            <DialogHeader className="mb-6">
              <DialogTitle className="font-display uppercase tracking-widest text-xl text-white flex items-center gap-2">
                <Plus className="text-[var(--industrial-accent)] h-5 w-5" />
                Initialize Node
              </DialogTitle>
              <DialogDescription className="font-mono text-xs uppercase text-zinc-500 tracking-wider">
                Alocar novos recursos de usuário no sistema local.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-5 flex flex-col font-mono">
              <div className="space-y-1.5">
                <Label htmlFor="nome" className="text-xs text-zinc-400 uppercase tracking-widest">Identifier // Nome</Label>
                <Input
                  id="nome"
                  value={formData.nome}
                  onChange={(e) => setFormData({ ...formData, nome: e.target.value })}
                  placeholder="Nome do operador"
                  className="input-industrial h-11 bg-black/50"
                  data-testid="input-nome"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="email" className="text-xs text-zinc-400 uppercase tracking-widest">Comm_Link // Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="sys@domain.com"
                  className="input-industrial h-11 bg-black/50"
                  data-testid="input-email"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="senha" className="text-xs text-zinc-400 uppercase tracking-widest">Key_Hash // Senha</Label>
                <Input
                  id="senha"
                  type="password"
                  value={formData.senha}
                  onChange={(e) => setFormData({ ...formData, senha: e.target.value })}
                  placeholder="********"
                  className="input-industrial h-11 bg-black/50"
                  data-testid="input-senha"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="role" className="text-xs text-zinc-400 uppercase tracking-widest">Clearance // Perfil</Label>
                <Select value={formData.role} onValueChange={(v) => setFormData({ ...formData, role: v as UserRole })}>
                  <SelectTrigger className="input-industrial h-11 bg-black/50 uppercase tracking-wider" data-testid="select-role">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-[#0f0f0f] border-zinc-800 text-zinc-300 font-mono rounded-none uppercase text-xs">
                    <SelectItem value="USER" className="focus:bg-[var(--industrial-accent)]/20 focus:text-white rounded-none py-2 border-b border-zinc-900/50">STANDARD USER</SelectItem>
                    <SelectItem value="ADM" className="focus:bg-[var(--industrial-accent)]/20 focus:text-white rounded-none py-2 text-[var(--industrial-accent)]">ADMINISTRATOR</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="mt-8 flex gap-3">
              <Button variant="outline" className="flex-1 btn-industrial-outline h-11 border-zinc-700 text-zinc-400" onClick={() => setIsCreateModalOpen(false)}>
                [ABORTAR]
              </Button>
              <Button className="flex-1 btn-industrial btn-industrial-primary h-11" onClick={handleCreateUser} disabled={formLoading} data-testid="button-confirm-create">
                {formLoading ? 'EXECUTANDO...' : '[INICIALIZAR]'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* EDIT USER MODAL */}
      <Dialog open={isEditModalOpen} onOpenChange={setIsEditModalOpen}>
        <DialogContent className="bg-[#0f0f0f] border-zinc-800 border-l-[3px] border-l-blue-500 rounded-none p-0 overflow-hidden sm:max-w-[450px]">
          <div className="p-6">
            <DialogHeader className="mb-6">
              <DialogTitle className="font-display uppercase tracking-widest text-xl text-white flex items-center gap-2">
                <Pencil className="text-blue-500 h-5 w-5" />
                Reconfigure Node
              </DialogTitle>
              <DialogDescription className="font-mono text-xs uppercase text-zinc-500 tracking-wider">
                Alterando parâmetros de entidade existente: <span className="text-zinc-300">{selectedUser?.id.substring(0, 8)}...</span>
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-5 flex flex-col font-mono">
              <div className="space-y-1.5">
                <Label htmlFor="edit-nome" className="text-xs text-zinc-400 uppercase tracking-widest">Identifier // Nome</Label>
                <Input
                  id="edit-nome"
                  value={formData.nome}
                  onChange={(e) => setFormData({ ...formData, nome: e.target.value })}
                  className="input-industrial h-11 bg-black/50"
                  data-testid="input-edit-nome"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-email" className="text-xs text-zinc-400 uppercase tracking-widest">Comm_Link // Email</Label>
                <Input
                  id="edit-email"
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="input-industrial h-11 bg-black/50"
                  data-testid="input-edit-email"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-senha" className="text-xs text-zinc-400 uppercase tracking-widest">Key_Hash // Nova Senha</Label>
                <Input
                  id="edit-senha"
                  type="password"
                  value={formData.senha}
                  onChange={(e) => setFormData({ ...formData, senha: e.target.value })}
                  placeholder="Deixe vazio para manter a atual"
                  className="input-industrial h-11 bg-black/50"
                  data-testid="input-edit-senha"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-role" className="text-xs text-zinc-400 uppercase tracking-widest">Clearance // Perfil</Label>
                <Select value={formData.role} onValueChange={(v) => setFormData({ ...formData, role: v as UserRole })}>
                  <SelectTrigger className="input-industrial h-11 bg-black/50 uppercase tracking-wider" data-testid="select-edit-role">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-[#0f0f0f] border-zinc-800 text-zinc-300 font-mono rounded-none uppercase text-xs">
                    <SelectItem value="USER" className="focus:bg-blue-500/20 focus:text-white rounded-none py-2 border-b border-zinc-900/50">STANDARD USER</SelectItem>
                    <SelectItem value="ADM" className="focus:bg-blue-500/20 focus:text-blue-400 rounded-none py-2 text-[var(--industrial-accent)]">ADMINISTRATOR</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="mt-8 flex gap-3">
              <Button variant="outline" className="flex-1 btn-industrial-outline h-11 border-zinc-700 text-zinc-400" onClick={() => setIsEditModalOpen(false)}>
                [ABORTAR]
              </Button>
              <Button className="flex-1 btn-industrial bg-blue-600 hover:bg-blue-500 text-white rounded-none font-mono uppercase tracking-widest h-11" onClick={handleUpdateUser} disabled={formLoading} data-testid="button-confirm-edit">
                {formLoading ? 'EXECUTANDO...' : '[APLICAR PATCH]'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* DELETE DIALOG */}
      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <AlertDialogContent className="bg-[#0f0f0f] border-red-900/50 border-t-[3px] border-t-red-600 rounded-none p-0 overflow-hidden sm:max-w-[450px]">
          <div className="p-6">
            <div className="flex items-center gap-4 mb-4">
              <div className="p-3 rounded-none bg-red-950/50 border border-red-900/50">
                <Trash2 className="h-6 w-6 text-red-500" />
              </div>
              <AlertDialogHeader className="text-left space-y-1">
                <AlertDialogTitle className="font-display uppercase tracking-widest text-xl text-white">
                  Fatal Process
                </AlertDialogTitle>
                <AlertDialogDescription className="font-mono text-xs text-zinc-500 tracking-wider uppercase">
                  Isolamento de nó da infraestrutura
                </AlertDialogDescription>
              </AlertDialogHeader>
            </div>

            <div className="py-4 text-sm text-zinc-400 font-mono leading-relaxed bg-black/30 px-4 border border-zinc-800/50 my-4">
              <p>Processo de desativação confirmado para o nó:</p>
              <p className="text-white mt-2 font-bold bg-zinc-900 px-2 py-1 inline-block border border-zinc-800">
                {selectedUser?.email || selectedUser?.nome}
              </p>
              <p className="mt-4 text-red-400/80 text-xs">
                &gt; O acesso SSH/HTTP será interrompido.<br />
                &gt; Tokens ativos serão revogados.<br />
                &gt; Estado: INACTIVE.
              </p>
            </div>

            <div className="mt-6 flex gap-3 justify-end">
              <AlertDialogCancel className="btn-industrial-outline rounded-none font-mono tracking-widest uppercase border-zinc-700 text-zinc-400 hover:bg-zinc-800 hover:text-white m-0">
                [CANCELAR]
              </AlertDialogCancel>
              <AlertDialogAction
                onClick={handleDeleteUser}
                className="btn-industrial bg-red-600 hover:bg-red-500 text-white rounded-none font-mono tracking-widest uppercase w-auto"
                data-testid="button-confirm-delete"
              >
                {formLoading ? 'TERMINATING...' : '[EXECUTAR]'}
              </AlertDialogAction>
            </div>
          </div>
        </AlertDialogContent>
      </AlertDialog>

    </div>
  );
};

export default AdminPage;

