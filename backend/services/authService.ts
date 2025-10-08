import { createUser } from '../db';
import { Wallet } from 'ethers';

export const generateAnonymousUser = async () => {
    const walletAddress = Wallet.createRandom().address;
    await createUser(walletAddress);
    return walletAddress;
};
