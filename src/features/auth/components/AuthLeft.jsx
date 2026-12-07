import Rectangle1 from '../../../assets/icons/Rectangle1.png';
import Reactangle2 from '../../../assets/icons/Rectangle2.png';
import Rectangle3 from '../../../assets/icons/Rectangle3.png';
import Rectangle4 from '../../../assets/icons/Rectangle4.png';
import Logo from './Logo';

import LogoImg from '../../../assets/icons/logo.png';

function AuthLeft() {
  return (
    <>
      <div className='hidden max-[960px]:flex w-full mt-4 sm:mt-10 py-2 sm:py-4 px-4 items-center justify-center gap-2.5 shrink-0'>
        <img src={LogoImg} alt="Inzaar Logo" className='w-10 h-9 sm:w-12 sm:h-11 object-contain' />
        <p className='font-[900] text-xl sm:text-2xl text-black'>Inzaar.org</p>
      </div>
      <div className=' max-w-[662px] w-[50%] h-full bg-gradient-to-bl rounded-bl-2xl rounded-tl-2xl from-[#B666E7] via-[#7F60EA] to-[#3758EE] relative overflow-hidden max-[960px]:hidden'>

        <img src={Rectangle1} alt="rectangle 1" className='w-[239px] h-[150px] mt-10 ml-10 absolute -left-10 -top-10' />
        <Logo />
        {/* <div className='w-[239px] h-[239px] bg-gradient-to-r from-[#D9D9D9BF]/75 to-[#D9D9D933]/20 -rotate-[100deg] rounded-[43px] absolute -top-[145px] -left-[62px]'></div> */}
        <img src={Reactangle2} alt="rectangle 2" className='w-[104px] h-[104px] mt-10 ml-20 absolute left-[340px] top-[350px]' />
        <img src={Rectangle3} alt="rectangle 3" className='w-[150px] h-[221px] mt-10 ml-10 absolute bottom-0 -left-10' />
        <img src={Rectangle4} alt="rectangle 4" className='w-[240px] h-[200px] mt-10 ml-20 absolute bottom-0 left-[400px]' />

      </div>
    </>
  )
}

export default AuthLeft
