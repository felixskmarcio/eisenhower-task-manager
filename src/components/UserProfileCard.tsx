import React, { useState, useRef, useEffect } from 'react';
import { Card } from './ui/card';
import { Separator } from './ui/separator';
import { Button } from './ui/button';
import { User, Camera, Key, Eye, EyeOff, Save, CheckCircle } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { toast } from '../hooks/use-toast';
import { changePassword, hasPasswordSession } from '../services/profileService';
import { resolveApiUrl } from '../services/apiClient';

/**
 * Card de perfil do usuário para a página de configurações.
 * Permite editar nome, foto e senha (quem entrou por e-mail e senha).
 */
const UserProfileCard = () => {
    const { profile, updateProfile, uploadPhoto } = useAuth();

    // Estado do nome
    const [nome, setNome] = useState('');
    const [savingName, setSavingName] = useState(false);
    const [nameSuccess, setNameSuccess] = useState(false);

    // Estado do avatar
    const [savingPhoto, setSavingPhoto] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    // Estado da senha
    const [showPasswordSection, setShowPasswordSection] = useState(false);
    const [currentPwd, setCurrentPwd] = useState('');
    const [newPwd, setNewPwd] = useState('');
    const [confirmPwd, setConfirmPwd] = useState('');
    const [showCurrentPwd, setShowCurrentPwd] = useState(false);
    const [showNewPwd, setShowNewPwd] = useState(false);
    const [savingPwd, setSavingPwd] = useState(false);
    const [pwdError, setPwdError] = useState('');

    // Verificar se tem sessão por senha, para mostrar a seção de alterar senha
    const [canChangePassword, setCanChangePassword] = useState(false);

    useEffect(() => {
        if (profile?.nome) {
            setNome(profile.nome);
        }
    }, [profile?.nome]);

    useEffect(() => {
        hasPasswordSession().then(setCanChangePassword);
    }, []);

    // ==== Handlers ====

    const handleSaveName = async () => {
        if (!nome.trim()) return;
        setSavingName(true);
        setNameSuccess(false);

        const result = await updateProfile({ nome: nome.trim() });

        if (result.success) {
            setNameSuccess(true);
            toast({
                title: 'Nome atualizado',
                description: 'Seu nome foi salvo com sucesso.',
            });
            setTimeout(() => setNameSuccess(false), 2000);
        } else {
            toast({
                title: 'Erro ao salvar nome',
                description: result.error || 'Tente novamente.',
                variant: 'destructive',
            });
        }

        setSavingName(false);
    };

    const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setSavingPhoto(true);

        try {
            // Manda o arquivo de verdade: o servidor reprocessa a imagem (valida, redimensiona,
            // tira metadados) em vez de guardar uma data URL enorme.
            const result = await uploadPhoto(file);

            if (result.success) {
                toast({
                    title: 'Foto atualizada',
                    description: 'Sua foto de perfil foi salva.',
                });
            } else {
                toast({
                    title: 'Erro ao salvar foto',
                    description: result.error || 'Tente novamente.',
                    variant: 'destructive',
                });
            }
        } catch (error) {
            toast({
                title: 'Erro na imagem',
                description: error instanceof Error ? error.message : 'Arquivo inválido.',
                variant: 'destructive',
            });
        }

        setSavingPhoto(false);
        // Limpar input para permitir re-upload do mesmo arquivo
        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    const handleRemovePhoto = async (e: React.MouseEvent) => {
        e.stopPropagation(); // não abre o seletor de arquivo, que fica no mesmo elemento pai
        setSavingPhoto(true);
        const result = await updateProfile({ foto_url: null });
        if (result.success) {
            toast({ title: 'Foto removida' });
        } else {
            toast({ title: 'Erro ao remover foto', description: result.error || 'Tente novamente.', variant: 'destructive' });
        }
        setSavingPhoto(false);
    };

    const handleChangePassword = async () => {
        setPwdError('');

        if (!currentPwd) {
            setPwdError('Informe a senha atual.');
            return;
        }
        if (newPwd.length < 8) {
            setPwdError('A nova senha deve ter pelo menos 8 caracteres.');
            return;
        }
        if (newPwd !== confirmPwd) {
            setPwdError('As senhas não conferem.');
            return;
        }

        setSavingPwd(true);
        const result = await changePassword(currentPwd, newPwd);

        if (result.success) {
            toast({
                title: 'Senha alterada',
                description: 'Sua senha foi atualizada com sucesso.',
            });
            setCurrentPwd('');
            setNewPwd('');
            setConfirmPwd('');
        } else {
            setPwdError(result.error || 'Erro ao alterar senha.');
        }

        setSavingPwd(false);
    };

    // ==== Render ====

    // O servidor guarda só o caminho (ex.: /uploads/photos/x.webp), relativo à própria API,
    // não ao front-end — por isso precisa virar URL absoluta para o <img>.
    const fotoUrl = profile?.foto_url ? resolveApiUrl(profile.foto_url) : null;
    const userEmail = profile?.email || '';

    return (
        <Card className="p-6 mb-8 bg-white border-[#e5e7eb] rounded-lg shadow-none">
            <h2 className="text-lg font-bold mb-2 flex items-center gap-2 text-[#0f172a] uppercase tracking-wide">
                <User className="h-4 w-4 text-[#4f46e5]" />
                Meu Perfil
            </h2>
            <Separator className="my-4 bg-[#f1f5f9]" />

            {/* Avatar + Info básica */}
            <div className="flex items-start gap-5 mb-6">
                {/* Avatar com upload */}
                <div className="profile-avatar-wrapper">
                    {fotoUrl ? (
                        <>
                            <img
                                src={fotoUrl}
                                alt="Foto de perfil"
                                className="profile-avatar-img"
                                data-testid="profile-avatar-img"
                            />
                            <button
                                type="button"
                                onClick={handleRemovePhoto}
                                className="profile-avatar-remove"
                                aria-label="Remover foto"
                                title="Remover foto"
                                data-testid="profile-remove-photo-btn"
                            >
                                ×
                            </button>
                        </>
                    ) : (
                        <div className="profile-avatar-placeholder">
                            <User className="h-8 w-8 text-[#556478]" />
                        </div>
                    )}

                    <button
                        type="button"
                        className="profile-avatar-overlay"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={savingPhoto}
                        aria-label={savingPhoto ? 'Enviando foto' : 'Alterar foto do perfil'}
                        title="Alterar a foto"
                    >
                        {savingPhoto ? (
                            <span className="profile-spinner" />
                        ) : (
                            <Camera className="h-5 w-5 text-white" aria-hidden="true" />
                        )}
                    </button>

                    <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handlePhotoUpload}
                        className="hidden"
                        id="profile-photo-input"
                    />
                </div>

                {/* Email e status */}
                <div className="flex-1 min-w-0">
                    <p className="text-sm text-[#0f172a] font-medium truncate" title={userEmail}>
                        {userEmail || 'Email não disponível'}
                    </p>
                    <p className="text-xs text-[#556478] mt-1">
                        Clique na foto para alterar
                    </p>
                </div>
            </div>

            {/* Seção: Nome */}
            <div className="profile-section-divider">
                <span className="text-xs font-bold text-[#556478] uppercase tracking-wider">
                    Nome de Exibição
                </span>
            </div>

            <div className={`flex gap-3 ${nameSuccess ? 'profile-success-flash' : ''}`}>
                <input
                    type="text"
                    value={nome}
                    onChange={(e) => setNome(e.target.value)}
                    placeholder="Seu nome..."
                    className="profile-input flex-1"
                    maxLength={100}
                    id="profile-name-input"
                    aria-label="Nome de exibição"
                    onKeyDown={(e) => {
                        if (e.key === 'Enter') handleSaveName();
                    }}
                />
                <Button
                    onClick={handleSaveName}
                    disabled={savingName || !nome.trim()}
                    className="rounded-lg bg-[#4f46e5] text-white hover:bg-[#4338ca] font-bold uppercase tracking-wider border-none text-xs px-4 h-[42px]"
                    id="profile-save-name-btn"
                >
                    {savingName ? (
                        <span className="profile-spinner" />
                    ) : nameSuccess ? (
                        <CheckCircle className="h-4 w-4" />
                    ) : (
                        <>
                            <Save className="h-3.5 w-3.5 mr-1.5" />
                            Salvar
                        </>
                    )}
                </Button>
            </div>

            {/* Seção: Alterar Senha (quem entrou por e-mail e senha) */}
            {canChangePassword && (
                <>
                    <div className="profile-section-divider">
                        <span className="text-xs font-bold text-[#556478] uppercase tracking-wider">
                            Segurança
                        </span>
                    </div>

                    {!showPasswordSection ? (
                        <Button
                            variant="outline"
                            onClick={() => setShowPasswordSection(true)}
                            className="rounded-lg border-[#e5e7eb] text-[#556478] hover:text-[#4f46e5] hover:border-[#4f46e5]/30 hover:bg-[#4f46e5]/5 uppercase text-xs font-bold tracking-wider w-full h-10"
                            id="profile-show-password-btn"
                        >
                            <Key className="h-3.5 w-3.5 mr-2" />
                            Alterar Senha
                        </Button>
                    ) : (
                        <div className="space-y-3">
                            {/* Senha atual */}
                            <div className="profile-password-field">
                                <input
                                    type={showCurrentPwd ? 'text' : 'password'}
                                    value={currentPwd}
                                    onChange={(e) => setCurrentPwd(e.target.value)}
                                    placeholder="Senha atual"
                                    className="profile-input pr-10"
                                    id="profile-current-password"
                                />
                                <button
                                    type="button"
                                    className="profile-password-toggle"
                                    onClick={() => setShowCurrentPwd(!showCurrentPwd)}
                                    aria-label="Mostrar/ocultar senha atual"
                                >
                                    {showCurrentPwd ? <EyeOff size={16} /> : <Eye size={16} />}
                                </button>
                            </div>

                            {/* Nova senha + Confirmar */}
                            <div className="profile-password-grid">
                                <div className="profile-password-field">
                                    <input
                                        type={showNewPwd ? 'text' : 'password'}
                                        value={newPwd}
                                        onChange={(e) => setNewPwd(e.target.value)}
                                        placeholder="Nova senha"
                                        className="profile-input pr-10"
                                        id="profile-new-password"
                                    />
                                    <button
                                        type="button"
                                        className="profile-password-toggle"
                                        onClick={() => setShowNewPwd(!showNewPwd)}
                                        aria-label="Mostrar/ocultar nova senha"
                                    >
                                        {showNewPwd ? <EyeOff size={16} /> : <Eye size={16} />}
                                    </button>
                                </div>

                                <input
                                    type={showNewPwd ? 'text' : 'password'}
                                    value={confirmPwd}
                                    onChange={(e) => setConfirmPwd(e.target.value)}
                                    placeholder="Confirmar nova senha"
                                    className="profile-input"
                                    id="profile-confirm-password"
                                />
                            </div>

                            {/* Erro inline */}
                            {pwdError && (
                                <p className="profile-error-msg profile-shake">{pwdError}</p>
                            )}

                            {/* Botões */}
                            <div className="flex gap-3">
                                <Button
                                    onClick={handleChangePassword}
                                    disabled={savingPwd}
                                    className="rounded-lg bg-[#4f46e5] text-white hover:bg-[#4338ca] font-bold uppercase tracking-wider border-none text-xs px-6 h-10 flex-1"
                                    id="profile-change-password-btn"
                                >
                                    {savingPwd ? (
                                        <>
                                            <span className="profile-spinner mr-2" />
                                            Alterando...
                                        </>
                                    ) : (
                                        <>
                                            <Key className="h-3.5 w-3.5 mr-1.5" />
                                            Confirmar Alteração
                                        </>
                                    )}
                                </Button>
                                <Button
                                    variant="outline"
                                    onClick={() => {
                                        setShowPasswordSection(false);
                                        setCurrentPwd('');
                                        setNewPwd('');
                                        setConfirmPwd('');
                                        setPwdError('');
                                    }}
                                    className="rounded-lg border-[#e5e7eb] text-[#556478] hover:text-[#0f172a] uppercase text-xs tracking-wider"
                                    id="profile-cancel-password-btn"
                                >
                                    Cancelar
                                </Button>
                            </div>
                        </div>
                    )}
                </>
            )}
        </Card>
    );
};

export default UserProfileCard;
