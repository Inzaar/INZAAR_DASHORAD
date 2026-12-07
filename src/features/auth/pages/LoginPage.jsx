import AuthLeft from '../components/AuthLeft';
import AuthPage from '@/components/layouts/AuthPage';
import RightAuth from '../components/AuthRight';
import AuthHeading from '../components/AuthHeading';
import Input1 from '@/components/ui/inputs/Input1';
import GradiantButton from '@/components/ui/buttons/GradiantButton';
import GrayButton from '@/components/ui/buttons/GrayButton';
import GoogleLoginButton from '@/components/ui/buttons/GoogleLoginButton';
import AuthText from '../components/AuthText';
import { login } from '@/api/auth';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useEffect, useState } from 'react';

import { useTranslation } from 'react-i18next';
import { useAuth } from '@/context/AuthContext';
import ErrorAlert from '@/components/ui/alerts/ErrorAlert';

const LoginPage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { login: authLogin, loginAsGuest } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');



  useEffect(() => {
    localStorage.removeItem('firstName');
    localStorage.removeItem('userId');
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (email === '' || password === '') {
      setError(t('auth.error_fill_all_fields', 'Please fill all fields'));
      return;
    }

    if (password.length < 8) {
      setError(t('auth.error_password_length', 'Password must be at least 8 characters long.'));
      return;
    }
    if (!/[A-Z]/.test(password)) {
      setError(t('auth.error_password_uppercase', 'Password must contain at least one uppercase letter.'));
      return;
    }
    if (!/[!@#$%^&*(),.?":{}|<>]/.test(password)) {
      setError(t('auth.error_password_special', 'Password must contain at least one special symbol.'));
      return;
    }

    setLoading(true);
    setError('');

    try {
      const res = await login({
        email: email.trim().toLowerCase(),
        password: password,
      });
      if (res.data && res.data.success && res.data.data) {
        const userData = res.data.data.user;
        console.log("userData", userData);

        authLogin({
          id: userData._id,
          name: `${userData.firstname || ''} ${userData.lastname || ''}`.trim(),
          firstname: userData.firstname,
          lastname: userData.lastname || '',
          email: userData.email,
          role: userData.role || 'student',
          assignedFeatures: userData.assignedFeatures || [],
          phone: userData.phone || null,
          profileImageUrl: userData.profileImageUrl || null,
          loggedIn: true
        }, res.data.data.token);

        // Store legacy localStorage keys
        localStorage.setItem('firstName', JSON.stringify(userData.firstname));
        localStorage.setItem('userId', JSON.stringify(userData._id));

        const redirectParam = searchParams.get('redirect');
        const courseIdParam = searchParams.get('courseId');
        const tabParam = searchParams.get('tab');

        if (userData.role === 'admin') {
          navigate('/admin-dashboard', { replace: true });
        } else if (userData.role === 'moderator') {
          navigate('/student-profiles', { replace: true });
        } else if (userData.role === 'management') {
          navigate('/management-dashboard', { replace: true });
        } else if (redirectParam) {
          const params = new URLSearchParams();
          if (tabParam) params.set('tab', tabParam);
          if (courseIdParam) params.set('courseId', courseIdParam);
          const qs = params.toString() ? `?${params.toString()}` : '';
          navigate(`${redirectParam}${qs}`, { replace: true });
        } else {
          navigate('/dashboard', { replace: true });
        }
      }
    } catch (error) {
      console.error("Login error:", error);
      if (error.code === "ERR_NETWORK") {
        setError(t('auth.error_network', 'Network error. Please check your internet connection or try again later.'));
      } else if (error.response) {
        if (error.response.status === 401) {
          setError(t('auth.error_invalid_credentials', 'Invalid email or password. Please try again.'));
        } else {
          console.log(error.response.data.message);
          setError(error.response.data.message);
        }
      } else if (error.request) {
        setError(t('auth.error_no_response', 'No response from server. Please try again later.'));
      } else {
        setError(t('auth.error_unexpected', 'An unexpected error occurred. Please try again.'));
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGuestLogin = () => {
    loginAsGuest();
    const redirectParam = searchParams.get('redirect');
    const courseIdParam = searchParams.get('courseId');
    const tabParam = searchParams.get('tab');
    if (redirectParam) {
      const params = new URLSearchParams();
      if (tabParam) params.set('tab', tabParam);
      if (courseIdParam) params.set('courseId', courseIdParam);
      const qs = params.toString() ? `?${params.toString()}` : '';
      navigate(`${redirectParam}${qs}`, { replace: true });
    } else {
      navigate('/dashboard', { replace: true });
    }
  };

  return (
    <AuthPage>
      <AuthLeft />
      <RightAuth className="min-[961px]:my-auto max-[960px]:mt-0 max-[960px]:pt-3 gap-2.5 sm:gap-3.5 py-4 sm:py-6">
        <div className='max-w-[500px] w-full mb-1 sm:mb-2'>
          <AuthHeading>
            {t('auth.welcome', 'Welcome to Inzaar.org LMS Portal')}
          </AuthHeading>
          <p className='text-[#71717A] text-xs sm:text-[13px]'>{t('auth.create_or_sign_in', 'Create your account or sign in.')}</p>
        </div>

        <form onSubmit={handleSubmit} className="w-full max-w-[500px] flex flex-col items-center gap-3 sm:gap-4">
          <Input1
            label={t('auth.email', 'Email')}
            name="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value.toLowerCase())}
          />
          <Input1
            label={t('auth.password', 'Password')}
            name="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />

          <div className="w-full flex justify-end -mt-1 sm:-mt-2">
            <Link
              to="/forgot-password"
              className="text-xs sm:text-[14px] text-[#B566E7] hover:text-[#9333EA] hover:underline transition-colors font-medium"
            >
              {t('auth.forgot_password_question', 'Forgot Password?')}
            </Link>
          </div>

          <ErrorAlert message={error} />

          <div className="w-full max-w-[500px]">
            <GradiantButton onClick={handleSubmit} className="w-full h-[46px] sm:h-[52px] rounded" type="submit">
              {loading ? t('auth.signing_in', 'Signing in...') : t('auth.sign_in', 'Sign in')}
            </GradiantButton>
          </div>
        </form>

        <p className='text-[#636363] text-xs sm:text-base my-0.5 sm:my-1'>{t('auth.or', 'Or')}</p>
        <GoogleLoginButton onClick={() => alert('Google OAuth integration pending setup')} className="w-full max-w-[500px] h-[46px] sm:h-[52px] mb-2 sm:mb-3" />
        <GrayButton onClick={handleGuestLogin} className="w-full max-w-[500px] h-[46px] sm:h-[52px] rounded mb-3 sm:mb-5">
          {t('auth.continue_as_guest', 'Continue As A Guest')}
        </GrayButton>
        <AuthText />
      </RightAuth>
    </AuthPage>
  );
};

export default LoginPage;