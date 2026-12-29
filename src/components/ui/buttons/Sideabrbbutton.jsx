import { Link } from "react-router-dom";
function Sideabrbbutton({ children, isActive, onClick, to }) {
  const Element = to ? Link : "label";
  return (
    <Element
      to={to}
      aria-current={to && isActive ? "page" : undefined}
      onClick={onClick}
      className={`w-full py-2.5 px-3 flex items-center justify-start text-[16px] cursor-pointer text-left transition-all rounded-lg
      ${
        isActive
          ? "text-[#265CEB] bg-[#265CEB]/10 font-medium"
          : "text-[#6A6F78] hover:text-[#265CEB] hover:bg-gray-50"
      }
      `}
    >
      {/* 
      <input
        type='checkbox'
        className='w-[12px] h-[12px] accent-[#265CEB]'

        checked={isActive}

        readOnly
      />
      */}
      <div className="select-none flex-1 overflow-hidden text-ellipsis whitespace-nowrap text-left pr-2">
        {children}
      </div>
    </Element>
  );
}

export default Sideabrbbutton;
