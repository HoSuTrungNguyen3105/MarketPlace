import React from "react";
import Posts from "../../components/Post/Posts";

const Home = () => {
  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-800 mb-1">ReUseHub</h1>
      <p className="text-gray-500 mb-5">
        Give Things a Second Life — tặng, trao đổi và mua bán đồ cũ trong cộng
        đồng.
      </p>
      <Posts />
    </div>
  );
};

export default Home;
