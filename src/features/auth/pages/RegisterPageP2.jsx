import React, { useState, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { ArrowLeft, CheckCircle2 } from 'lucide-react'
import AuthPage from '../../../components/layouts/AuthPage'
import AuthLeft from '../components/AuthLeft'
import AuthRight from '../components/AuthRight'
import AuthHeading from '../components/AuthHeading'
import Input1 from '../../../components/ui/inputs/Input1'
import Textarea1 from '../../../components/ui/inputs/Textarea1'
import OtpInput from '@/components/ui/inputs/OtpInput'
import GradiantButton from '../../../components/ui/buttons/GradiantButton'
import AuthText from '../components/AuthText'
import ErrorAlert from '@/components/ui/alerts/ErrorAlert'
import { useRegister } from '../context/RegisterContext'
import { register as registerUser, sendRegisterOtp } from '../../../api/auth'
import { useAuth } from '../../../context/AuthContext'
import { useTranslation } from 'react-i18next'
import EducationalQualificationInput from '@/components/shared/EducationalQualificationInput'
import NationalitySelect from '@/components/shared/NationalitySelect'

function RegisterPageP2() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { formData, updateFormData } = useRegister();
  const { login } = useAuth();
  
  const [step, setStep] = useState('form'); // 'form' | 'otp'
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [genderError, setGenderError] = useState('');
  const [dobError, setDobError] = useState('');
  const [nationalityError, setNationalityError] = useState('');
  const [permanentAddressError, setPermanentAddressError] = useState('');

  // Returns the maximum allowed DOB (today - 10 years) in "YYYY-MM-DD" format
  const getMaxAllowedDOB = () => {
    const today = new Date();
    today.setFullYear(today.getFullYear() - 10);
    return today.toISOString().split('T')[0];
  };

  useEffect(() => {
    if (!formData.firstname || !formData.email || !formData.password) {
      navigate('/register', { replace: true });
    }
  }, [formData.firstname, formData.email, formData.password, navigate]);

  const handleChange = (e) => {
    let { name, value } = e.target;

    if (name === "Gender") {
      setGenderError('');
    } else if (name === "DOB") {
      setDobError('');
    } else if (name === "Nationality") {
      setNationalityError('');
    } else if (name === "Permanent Address") {
      setPermanentAddressError('');
    }

    // Auto-capitalize first letter for certain fields
    if (["Nationality", "Permanent Address", "Educational Qualification"].includes(name) && value.length > 0) {
      value = value.charAt(0).toUpperCase() + value.slice(1);
    }

    const fieldMap = {
      "Gender": "gender",
      "DOB": "dob",
      "Educational Qualification": "educationQualification",
      "Nationality": "nationality",
      "Permanent Address": "permanentAddress",
      "Already Attended a Religious Course, give details if any:": "attendedReligiousCourseDetails",
      "How Did You Come To Know About Inzaar/Course:": "referralSource"
    };
    updateFormData({ [fieldMap[name] || name]: value });
  };

  // Step 1: User clicks "Completed", system sends OTP email first
  const handleSendOtpAndProceed = async (e) => {
    if (e) e.preventDefault();
    setError('');
    setMessage('');
    setGenderError('');
    setDobError('');
    setNationalityError('');
    setPermanentAddressError('');

    let hasError = false;

    if (!formData.gender || formData.gender === "Choose") {
      setGenderError(t('auth.error_gender_required', 'Gender is required.'));
      hasError = true;
    }

    if (!formData.dob) {
      setDobError(t('auth.error_dob_required', 'Date of birth is required.'));
      hasError = true;
    } else {
      // Age validation — must be at least 10 years old
      const dobDate = new Date(formData.dob);
      const minAgeDate = new Date();
      minAgeDate.setFullYear(minAgeDate.getFullYear() - 10);
      if (dobDate > minAgeDate) {
        setDobError(t('auth.error_min_age', 'You must be at least 10 years old to register.'));
        hasError = true;
      }
    }

    if (!formData.nationality || !formData.nationality.trim()) {
      setNationalityError(t('auth.error_nationality_required', 'Nationality is required.'));
      hasError = true;
    }

    if (!formData.permanentAddress || !formData.permanentAddress.trim()) {
      setPermanentAddressError(t('auth.error_permanent_address_required', 'Permanent address is required.'));
      hasError = true;
    }

    if (hasError) {
      return;
    }

    setLoading(true);

    try {
      // Call backend to send 6-digit OTP to user's email
      const res = await sendRegisterOtp({
        email: formData.email,
        username: formData.username,
        firstname: formData.firstname
      });

      if (res.data.success) {
        setOtp('');
        setMessage(res.data.message || t('auth.otp_sent_success', 'Verification code sent to your email!'));
        setStep('otp');
      } else {
        setError(res.data.message || t('auth.otp_send_failed', 'Failed to send verification code.'));
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || t('auth.something_went_wrong', 'Something went wrong.'));
    } finally {
      setLoading(false);
    }
  };

  // Step 2: Resend OTP handler
  const handleResendOtp = async () => {
    setResending(true);
    setError('');
    setMessage('');
    try {
      const res = await sendRegisterOtp({
        email: formData.email,
        username: formData.username,
        firstname: formData.firstname
      });
      setMessage(res.data.message || t('auth.otp_resent_success', 'New verification code sent to your email!'));
    } catch (err) {
      setError(err.response?.data?.message || err.message || t('auth.otp_resend_failed', 'Failed to resend verification code.'));
    } finally {
      setResending(false);
    }
  };

  // Step 3: User submits OTP to complete registration
  const handleVerifyAndRegister = async (e) => {
    if (e) e.preventDefault();
    if (!otp || otp.length < 6) {
      setError(t('auth.error_invalid_otp', 'Please enter a valid 6-digit OTP code'));
      return;
    }

    setLoading(true);
    setError('');
    setMessage('');

    try {
      const res = await registerUser({
        ...formData,
        otp
      });

      if (res.data.success) {
        // Clear stored form data
        sessionStorage.removeItem('registerFormData');
        setShowSuccessModal(true);
      } else {
        setError(res.data.message || t('auth.registration_failed', 'Registration failed.'));
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || t('auth.something_went_wrong', 'Something went wrong.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthPage>
      <AuthLeft />
      <AuthRight className="flex flex-col gap-1 py-3 sm:py-6">
        {step === 'form' ? (
          <form onSubmit={handleSendOtpAndProceed} className="flex flex-col gap-2.5 sm:gap-3 w-full items-center">
            <div className='max-w-[500px] w-full flex items-center gap-2.5 sm:gap-3 mb-1'>
              <button type="button" onClick={() => navigate({ pathname: '/register', search: location.search })} className="text-[#00235A] hover:text-[#7F60EA] transition-colors">
                <ArrowLeft size={22} className="sm:w-6 sm:h-6" />
              </button>
              <AuthHeading>
                {t('auth.create_new_account', 'Create New Account')}
              </AuthHeading>
            </div>

            <div className='max-w-[500px] w-full text-center'>
              {error && <ErrorAlert message={error} />}
            </div>

            <div className='max-w-[500px] w-full flex gap-2'>
              <div className="w-[50%] flex flex-col items-start gap-1 sm:gap-1.5">
                <label className='text-xs sm:text-[14px] md:text-[15px] font-medium text-[#18181B] leading-tight'>{t('auth.gender_req', 'Gender*')}</label>
                <select
                  name="Gender"
                  value={formData.gender}
                  onChange={handleChange}
                  className={`w-full h-[46px] sm:h-[52px] border ${genderError ? 'border-red-500 outline-red-500' : 'border-[#71717A]/30 outline-[#71717A]'} text-[#71717A] text-xs sm:text-[14px] rounded px-2 bg-white`}
                >
                  <option value="Choose">{t('auth.choose', 'Choose')}</option>
                  <option value="Male">{t('auth.male', 'Male')}</option>
                  <option value="Female">{t('auth.female', 'Female')}</option>
                  <option value="Other">{t('auth.other', 'Other')}</option>
                </select>
                {genderError && <p className="text-red-500 text-xs sm:text-[13px] text-left">{genderError}</p>}
              </div>
              <div className="w-[50%]">
                <Input1
                  name="DOB"
                  label={t('auth.dob_req', 'DOB*')}
                  type="date"
                  placeholder={t('auth.your_age', 'your age')}
                  value={formData.dob}
                  onChange={handleChange}
                  max={getMaxAllowedDOB()}
                  isError={!!dobError}
                />
                {dobError && <p className="text-red-500 text-xs sm:text-[13px] mt-1 text-left">{dobError}</p>}
              </div>
            </div>

            <div className='max-w-[500px] w-full'>
              <EducationalQualificationInput
                value={formData.educationQualification || ''}
                onChange={(val) => updateFormData({ educationQualification: val })}
                label={t('auth.educational_qualification_req', 'Educational Qualification')}
                labelClassName="text-xs sm:text-[14px] md:text-[15px] font-medium text-[#18181B] leading-tight"
                containerClassName="flex flex-col gap-1 w-full"
                selectClassName="w-full h-[46px] sm:h-[52px] border border-[#71717A]/30 outline-[#71717A] text-[#71717A] text-xs sm:text-[14px] rounded px-2 bg-white"
                inputClassName="w-full h-[46px] sm:h-[52px] border border-[#71717A]/30 outline-[#71717A] text-[#18181B] text-xs sm:text-[14px] rounded px-3 mt-1"
                placeholder="Select Educational Qualification"
                otherPlaceholder="Specify your qualification"
              />
            </div>

            <div className='max-w-[500px] w-full'>
              <NationalitySelect
                name="Nationality"
                label={t('auth.nationality_req', 'Nationality*')}
                placeholder={t('select_nationality', 'Select Nationality')}
                value={formData.nationality || ''}
                onChange={handleChange}
                labelClassName="text-xs sm:text-[14px] md:text-[15px] font-medium text-[#18181B] leading-tight"
                className="h-[46px] sm:h-[52px] text-xs sm:text-[14px]"
                error={!!nationalityError}
              />
              {nationalityError && <p className="text-red-500 text-xs sm:text-[13px] mt-1 text-left">{nationalityError}</p>}
            </div>

            <div className='max-w-[500px] w-full'>
              <Input1
                name="Permanent Address"
                label={t('auth.permanent_address_req', 'Permanent Address*')}
                placeholder={t('auth.your_permanent_address', 'your Permanent Address')}
                value={formData.permanentAddress}
                onChange={handleChange}
                isError={!!permanentAddressError}
              />
              {permanentAddressError && <p className="text-red-500 text-xs sm:text-[13px] mt-1 text-left">{permanentAddressError}</p>}
            </div>

            <div className='max-w-[500px] w-full'>
              <Textarea1
                name="Already Attended a Religious Course, give details if any:"
                placeholder={t('auth.details', 'details')}
                value={formData.attendedReligiousCourseDetails}
                onChange={handleChange}
              />
            </div>

            <div className='max-w-[500px] w-full'>
              <Textarea1
                name="How Did You Come To Know About Inzaar/Course:"
                placeholder={t('auth.feedback', 'feedback')}
                value={formData.referralSource}
                onChange={handleChange}
              />
            </div>

            <GradiantButton
              type="submit"
              disabled={loading}
              className="w-full max-w-[500px] h-[46px] sm:h-[52px] rounded mt-2"
            >
              {loading ? t('auth.sending_otp', 'Sending Verification Code...') : t('auth.completed', 'Completed')}
            </GradiantButton>

            <AuthText className="mt-2 sm:mt-4" isRegisterPage={true} />
          </form>
        ) : (
          /* OTP Verification Screen */
          <form onSubmit={handleVerifyAndRegister} className="flex flex-col gap-3 sm:gap-4 w-full items-center my-auto max-w-[500px]">
            <div className='w-full flex items-center gap-2.5 sm:gap-3'>
              <button type="button" onClick={() => setStep('form')} className="text-[#00235A] hover:text-[#7F60EA] transition-colors">
                <ArrowLeft size={22} className="sm:w-6 sm:h-6" />
              </button>
              <AuthHeading>
                {t('auth.verify_otp', 'Verify Verification Code')}
              </AuthHeading>
            </div>

            <p className="text-gray-600 text-xs sm:text-sm text-left w-full">
              {t('auth.otp_sent_to', 'We sent a 6-digit verification code to')} <strong className="text-purple-900">{formData.email}</strong>
            </p>

            {error && <ErrorAlert message={error} />}
            {message && (
              <div className="w-full bg-green-50 text-green-700 p-2.5 sm:p-3 rounded-lg text-xs sm:text-sm border border-green-200 text-center font-medium">
                {message}
              </div>
            )}

            <div className="w-full flex flex-col gap-1.5 sm:gap-2 my-1 sm:my-2">
              <label className="text-[#18181B] text-xs sm:text-[15px] font-medium">
                {t('auth.enter_otp_label', 'Enter 6-Digit OTP')}
              </label>
              <OtpInput length={6} value={otp} onChange={setOtp} />
              
              <div className="flex justify-between items-center text-xs text-gray-500 px-1 mt-2">
                <button
                  type="button"
                  onClick={() => setStep('form')}
                  className="text-[#B566E7] hover:underline font-medium"
                >
                  ← {t('auth.edit_info', 'Edit Details')}
                </button>
                <button
                  type="button"
                  onClick={handleResendOtp}
                  disabled={resending || loading}
                  className="text-[#B566E7] hover:underline font-medium disabled:opacity-50"
                >
                  {resending ? t('auth.sending_code', 'Sending Code...') : t('auth.resend_otp', 'Resend Code')}
                </button>
              </div>
            </div>

            <GradiantButton
              type="submit"
              disabled={loading || resending || otp.length < 6}
              className="w-full h-[52px] rounded mt-2"
            >
              {loading ? t('auth.verifying', 'Verifying...') : t('auth.verify_and_create_account', 'Verify & Create Account')}
            </GradiantButton>

            <AuthText className="mt-[20px]" isRegisterPage={true} />
          </form>
        )}
      </AuthRight>

      {showSuccessModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="account-created-title"
        >
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6 sm:p-8 text-center flex flex-col items-center gap-4">
            <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center text-green-600">
              <CheckCircle2 size={36} />
            </div>
            <h3
              id="account-created-title"
              className="text-xl sm:text-2xl font-bold text-[#00235A]"
            >
              {t('auth.account_created_title', 'Account Created!')}
            </h3>
            <p className="text-gray-600 text-sm sm:text-base">
              {t('auth.account_created_popup_message', 'Your account has been created successfully.')}
            </p>
            <GradiantButton
              type="button"
              onClick={() => navigate({ pathname: '/login', search: location.search })}
              className="w-full h-[48px] sm:h-[52px] rounded mt-2"
            >
              {t('auth.back_to_login', 'Back to Login')}
            </GradiantButton>
          </div>
        </div>
      )}
    </AuthPage>
  )
}

export default RegisterPageP2
